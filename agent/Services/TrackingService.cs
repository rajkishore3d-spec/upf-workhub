using System;
using System.Collections.Generic;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using HRCWorkHub.Agent.Models;
using HRCWorkHub.Agent.Services;

namespace HRCWorkHub.Agent.Services
{
    /// <summary>
    /// Main Windows Background Service for HRC WorkHub Agent.
    /// 
    /// Startup flow:
    ///   1. Read PIN from appsettings / env (AGENT_PIN) / prompt
    ///   2. POST /api/auth/login → get userId, employeeId
    ///   3. POST /api/agent/register → get deviceId, deviceToken
    ///   4. POST /api/agent/session/start → get sessionId
    ///   5. GET /api/agent/config → get thresholds
    ///   6. Loop every 2s:
    ///      - Poll OS for foreground app + idle state (Win32Interop)
    ///      - Enqueue activity events to offline queue
    ///      - Heartbeat every 60s
    ///      - Screenshot every configurable interval (gate-checked)
    ///      - Flush offline queue → /api/agent/events (re-queue on network failure)
    ///      - Refresh tasks every 5 min
    ///   7. On stop: POST /api/agent/session/end with active/idle seconds
    /// </summary>
    public class TrackingService : BackgroundService
    {
        private readonly ILogger<TrackingService> _logger;
        private readonly ActivityTracker _activityTracker;
        private readonly ScreenshotCapturer _screenshotCapturer;
        private readonly OfflineQueue _offlineQueue;
        private readonly ApiClient _apiClient;

        // State — populated after auth
        public WorkMode CurrentMode { get; private set; } = WorkMode.None;
        public WorkdayState CurrentWorkdayState { get; private set; } = WorkdayState.NotStarted;
        public string? EmployeeId { get; private set; }
        public string? UserId { get; private set; }
        public string? EmployeeName { get; private set; }
        public string? DeviceId { get; private set; }
        public string? SessionId { get; private set; }

        // Timers
        private int _idleThresholdMinutes = 5;
        private int _screenshotIntervalMinutes = 30;
        private bool _screenshotEnabled = true;

        private DateTime _lastHeartbeatTime = DateTime.MinValue;
        private DateTime _lastScreenshotTime = DateTime.MinValue;
        private DateTime _lastConfigFetchTime = DateTime.MinValue;
        private DateTime _lastTaskFetchTime = DateTime.MinValue;
        private DateTime _sessionStartTime = DateTime.MinValue;

        private int _totalActiveSeconds = 0;
        private int _totalIdleSeconds = 0;
        private bool _wasIdle = false;
        private DateTime _lastStateChangeTime = DateTime.MinValue;

        public TrackingService(ILogger<TrackingService> logger)
        {
            _logger = logger;
            _activityTracker = new ActivityTracker();
            _screenshotCapturer = new ScreenshotCapturer();
            _offlineQueue = new OfflineQueue();

            // Read API base from env or use default
            string apiBase = Environment.GetEnvironmentVariable("HRC_API_URL") ?? "http://localhost:3001";
            _apiClient = new ApiClient(apiBase);

            _activityTracker.OnActivityEventGenerated += HandleActivityEvent;
        }

        private void HandleActivityEvent(ActivityEventItem item)
        {
            if (CurrentMode == WorkMode.Employee && CurrentWorkdayState == WorkdayState.Started)
            {
                _offlineQueue.Enqueue(item);
                _logger.LogDebug("[Event] {Type} | App: {App} | Domain: {Domain}", item.EventType, item.AppName, item.DomainContext);
            }
        }

        protected override async Task ExecuteAsync(CancellationToken stoppingToken)
        {
            _logger.LogInformation("HRC WorkHub Agent starting...");

            // ── STEP 1: AUTHENTICATE ────────────────────────────────────────
            string? pin = Environment.GetEnvironmentVariable("AGENT_PIN");
            if (string.IsNullOrWhiteSpace(pin))
            {
                // Try alternative env var names
                pin = Environment.GetEnvironmentVariable("HRC_AGENT_PIN");
            }

            LoginResponse? auth = null;
            int retries = 0;
            while (auth == null && !stoppingToken.IsCancellationRequested)
            {
                if (!string.IsNullOrWhiteSpace(pin))
                {
                    auth = await _apiClient.LoginAsync(pin);
                }
                if (auth == null)
                {
                    retries++;
                    _logger.LogWarning("[Auth] Login failed (attempt {R}). Retrying in 5s...", retries);
                    await Task.Delay(5000, stoppingToken);
                    pin = Environment.GetEnvironmentVariable("AGENT_PIN"); // re-read in case env changed
                }
            }

            if (stoppingToken.IsCancellationRequested) return;

            if (auth?.User == null || string.IsNullOrEmpty(auth.User.EmployeeId))
            {
                _logger.LogError("[Auth] Login returned no employee identity. Check AGENT_PIN / account role.");
                return;
            }

            UserId = auth.User.Id;
            EmployeeId = auth.User.EmployeeId;
            EmployeeName = auth.User.Name;
            CurrentMode = WorkMode.Employee;
            _logger.LogInformation("[Auth] Authenticated: {Name} (EmployeeId: {EmpId})", EmployeeName, EmployeeId);

            // ── STEP 2: REGISTER DEVICE ─────────────────────────────────────
            string deviceName = $"{Environment.MachineName}-WIN-AGENT";
            string fingerprint = $"CS-{Environment.MachineName}-{Environment.ProcessorCount}-{UserId}";

            DeviceRegistrationResponse? devReg = null;
            while (devReg == null && !stoppingToken.IsCancellationRequested)
            {
                devReg = await _apiClient.RegisterDeviceAsync(UserId!, deviceName, fingerprint);
                if (devReg == null)
                {
                    _logger.LogWarning("[Device] Registration failed, retrying...");
                    await Task.Delay(5000, stoppingToken);
                }
            }

            if (stoppingToken.IsCancellationRequested) return;

            DeviceId = devReg!.DeviceId;
            _logger.LogInformation("[Device] Registered: {DeviceId}", DeviceId);

            // ── STEP 3: START SESSION ────────────────────────────────────────
            string? sessionId = null;
            while (sessionId == null && !stoppingToken.IsCancellationRequested)
            {
                sessionId = await _apiClient.StartSessionAsync(EmployeeId!, DeviceId!);
                if (sessionId == null)
                {
                    _logger.LogWarning("[Session] Start failed, retrying...");
                    await Task.Delay(5000, stoppingToken);
                }
            }

            if (stoppingToken.IsCancellationRequested) return;

            SessionId = sessionId;
            CurrentWorkdayState = WorkdayState.Started;
            _sessionStartTime = DateTime.UtcNow;
            _lastStateChangeTime = DateTime.UtcNow;
            _logger.LogInformation("[Session] Started: {SessionId}", SessionId);

            // ── STEP 4: FETCH INITIAL CONFIG ─────────────────────────────────
            await RefreshConfigAsync();

            // ── STEP 5: FETCH INITIAL TASKS ──────────────────────────────────
            await RefreshTasksAsync();

            _logger.LogInformation("[Agent] HRC WorkHub Agent ACTIVE for {Name}. Press Ctrl+C to end workday.", EmployeeName);

            // ── MAIN LOOP ────────────────────────────────────────────────────
            while (!stoppingToken.IsCancellationRequested)
            {
                try
                {
                    DateTime now = DateTime.UtcNow;

                    // Config refresh every 10 minutes
                    if ((now - _lastConfigFetchTime).TotalMinutes >= 10)
                        await RefreshConfigAsync();

                    // Poll OS activity (idle detection + foreground app)
                    bool isNowIdle = _activityTracker.IsIdle(_idleThresholdMinutes);
                    _activityTracker.PollActivity(EmployeeId!, DeviceId!, SessionId, _idleThresholdMinutes);

                    // Track active/idle seconds for session end
                    var elapsed = (int)(now - _lastStateChangeTime).TotalSeconds;
                    if (_wasIdle != isNowIdle)
                    {
                        if (_wasIdle) _totalIdleSeconds += elapsed;
                        else _totalActiveSeconds += elapsed;
                        _wasIdle = isNowIdle;
                        _lastStateChangeTime = now;
                    }

                    // Heartbeat every 60 seconds
                    if ((now - _lastHeartbeatTime).TotalSeconds >= 60)
                    {
                        _lastHeartbeatTime = now;
                        bool hbOk = await _apiClient.SendHeartbeatAsync(DeviceId!);
                        if (hbOk) _logger.LogDebug("[Heartbeat] OK");
                        else _logger.LogWarning("[Heartbeat] Failed (offline?)");
                    }

                    // Screenshot gate (configurable interval, only when active)
                    if ((now - _lastScreenshotTime).TotalMinutes >= _screenshotIntervalMinutes)
                    {
                        _lastScreenshotTime = now;
                        if (_screenshotCapturer.CanCapture(CurrentMode, CurrentWorkdayState, isNowIdle, _screenshotEnabled))
                        {
                            byte[]? img = _screenshotCapturer.CaptureScreen();
                            if (img != null)
                            {
                                bool uploadOk = await _apiClient.UploadScreenshotAsync(EmployeeId!, DeviceId!, SessionId, img, isNowIdle);
                                _logger.LogInformation("[Screenshot] Captured ({Size}B) | Uploaded: {Ok}", img.Length, uploadOk);
                            }
                        }
                    }

                    // Task refresh every 5 minutes
                    if ((now - _lastTaskFetchTime).TotalMinutes >= 5)
                        await RefreshTasksAsync();

                    // Flush offline event queue
                    if (_offlineQueue.Count > 0)
                    {
                        var buffered = _offlineQueue.DequeueAll();
                        bool syncOk = await _apiClient.SendBatchActivityEventsAsync(buffered);
                        if (!syncOk)
                        {
                            // Re-queue on network failure (offline buffer)
                            foreach (var item in buffered) _offlineQueue.Enqueue(item);
                            _logger.LogWarning("[Sync] Re-queued {Count} events (network failure)", buffered.Count);
                        }
                        else
                        {
                            _logger.LogDebug("[Sync] Flushed {Count} events", buffered.Count);
                        }
                    }
                }
                catch (Exception ex) when (!stoppingToken.IsCancellationRequested)
                {
                    _logger.LogError(ex, "[Loop Error] {Msg}", ex.Message);
                }

                await Task.Delay(2000, stoppingToken).ConfigureAwait(false);
            }

            // ── SHUTDOWN: END SESSION ────────────────────────────────────────
            await EndSessionGracefullyAsync();
        }

        public override async Task StopAsync(CancellationToken cancellationToken)
        {
            _logger.LogInformation("[Agent] Stop requested. Ending session...");
            await EndSessionGracefullyAsync();
            await base.StopAsync(cancellationToken);
        }

        private async Task EndSessionGracefullyAsync()
        {
            if (SessionId == null || CurrentWorkdayState != WorkdayState.Started) return;
            CurrentWorkdayState = WorkdayState.Ended;

            // Flush remaining events before ending session
            if (_offlineQueue.Count > 0)
            {
                var remaining = _offlineQueue.DequeueAll();
                await _apiClient.SendBatchActivityEventsAsync(remaining);
            }

            // Final active/idle tally
            var elapsed = (int)(DateTime.UtcNow - _lastStateChangeTime).TotalSeconds;
            if (_wasIdle) _totalIdleSeconds += elapsed;
            else _totalActiveSeconds += elapsed;

            bool ok = await _apiClient.EndSessionAsync(SessionId, EmployeeId!, DeviceId!, _totalActiveSeconds, _totalIdleSeconds);
            _logger.LogInformation("[Session] Ended: Active={Active}s | Idle={Idle}s | API: {Ok}",
                _totalActiveSeconds, _totalIdleSeconds, ok ? "OK" : "FAILED");
        }

        private async Task RefreshConfigAsync()
        {
            _lastConfigFetchTime = DateTime.UtcNow;
            var config = await _apiClient.FetchConfigAsync();
            if (config != null)
            {
                _idleThresholdMinutes = config.IdleThresholdMinutes;
                _screenshotIntervalMinutes = config.ScreenshotIntervalMinutes;
                _screenshotEnabled = config.ScreenshotEnabled;
                _logger.LogInformation("[Config] Idle={Idle}m | Screenshot={SS}m | Enabled={En}",
                    _idleThresholdMinutes, _screenshotIntervalMinutes, _screenshotEnabled);
            }
        }

        private async Task RefreshTasksAsync()
        {
            if (EmployeeId == null) return;
            _lastTaskFetchTime = DateTime.UtcNow;
            var tasks = await _apiClient.FetchTasksAsync(EmployeeId);
            if (tasks.Count > 0)
            {
                _logger.LogInformation("[Tasks] {Count} active tasks:", tasks.Count);
                foreach (var t in tasks)
                    _logger.LogInformation("  [{Status}] {Title} ({Priority})", t.Status.ToUpper(), t.Title, t.Priority);
            }
        }
    }
}

