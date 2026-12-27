using System;
using System.Diagnostics;
using HRCWorkHub.Agent.Models;

namespace HRCWorkHub.Agent.Services
{
    public class ActivityTracker
    {
        private string _lastAppName = string.Empty;
        private string _lastWindowTitle = string.Empty;
        private bool _isCurrentlyIdle = false;

        public event Action<ActivityEventItem>? OnActivityEventGenerated;

        public bool IsIdle(int idleThresholdMinutes)
        {
            uint idleMs = Win32Interop.GetIdleMilliseconds();
            return idleMs >= (uint)(idleThresholdMinutes * 60 * 1000);
        }

        public void PollActivity(string employeeId, string deviceId, string? sessionId, int idleThresholdMinutes)
        {
            bool nowIdle = IsIdle(idleThresholdMinutes);

            // Idle state transition check
            if (nowIdle != _isCurrentlyIdle)
            {
                _isCurrentlyIdle = nowIdle;
                OnActivityEventGenerated?.Invoke(new ActivityEventItem
                {
                    EmployeeId = employeeId,
                    DeviceId = deviceId,
                    SessionId = sessionId,
                    EventType = nowIdle ? "idle" : "active",
                    AppName = _lastAppName,
                    DomainContext = _lastWindowTitle,
                    OccurredAt = DateTime.UtcNow
                });
            }

            // If active, track foreground application changes
            if (!_isCurrentlyIdle)
            {
                IntPtr hwnd = Win32Interop.GetForegroundWindow();
                if (hwnd != IntPtr.Zero)
                {
                    string title = Win32Interop.GetActiveWindowTitle();
                    Win32Interop.GetWindowThreadProcessId(hwnd, out uint procId);

                    string appName = string.Empty;
                    try
                    {
                        using var proc = Process.GetProcessById((int)procId);
                        appName = proc.ProcessName;
                    }
                    catch
                    {
                        appName = "Unknown";
                    }

                    if (appName != _lastAppName || title != _lastWindowTitle)
                    {
                        _lastAppName = appName;
                        _lastWindowTitle = title;

                        OnActivityEventGenerated?.Invoke(new ActivityEventItem
                        {
                            EmployeeId = employeeId,
                            DeviceId = deviceId,
                            SessionId = sessionId,
                            EventType = "app_change",
                            AppName = appName,
                            DomainContext = title,
                            OccurredAt = DateTime.UtcNow
                        });
                    }
                }
            }
        }
    }
}
