using System;
using System.Collections.Generic;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;
using System.Threading.Tasks;
using HRCWorkHub.Agent.Models;

namespace HRCWorkHub.Agent.Services
{
    public class ApiClient
    {
        private readonly HttpClient _client;
        private string _baseUrl;
        private string? _deviceToken;
        private string? _userToken;

        private static readonly JsonSerializerOptions _jsonOpts = new JsonSerializerOptions
        {
            PropertyNameCaseInsensitive = true,
            PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
        };

        public ApiClient(string baseUrl)
        {
            _baseUrl = baseUrl.TrimEnd('/');
            _client = new HttpClient { Timeout = TimeSpan.FromSeconds(15) };
        }

        // ── AUTH ─────────────────────────────────────────────────────────────

        /// <summary>Employee PIN login → returns token + user (id, role, employeeId, name)</summary>
        public async Task<LoginResponse?> LoginAsync(string pin)
        {
            try
            {
                var body = new StringContent(JsonSerializer.Serialize(new { pin }, _jsonOpts), Encoding.UTF8, "application/json");
                var res = await _client.PostAsync($"{_baseUrl}/api/auth/login", body);
                if (!res.IsSuccessStatusCode) return null;
                var json = await res.Content.ReadAsStringAsync();
                var resp = JsonSerializer.Deserialize<LoginResponse>(json, _jsonOpts);
                if (resp?.Token != null)
                {
                    _userToken = resp.Token;
                    _client.DefaultRequestHeaders.Remove("Authorization");
                    _client.DefaultRequestHeaders.Add("Authorization", $"Bearer {_userToken}");
                }
                return resp;
            }
            catch { return null; }
        }

        // ── DEVICE ───────────────────────────────────────────────────────────

        public void SetDeviceToken(string token)
        {
            _deviceToken = token;
            _client.DefaultRequestHeaders.Remove("X-Device-Token");
            _client.DefaultRequestHeaders.Add("X-Device-Token", token);
        }

        public async Task<DeviceRegistrationResponse?> RegisterDeviceAsync(string userId, string deviceName, string fingerprint)
        {
            try
            {
                var req = new DeviceRegistrationRequest
                {
                    UserId = userId,
                    DeviceName = deviceName,
                    DeviceFingerprint = fingerprint,
                    AgentVersion = "1.1.0-cs"
                };
                var content = new StringContent(JsonSerializer.Serialize(req, _jsonOpts), Encoding.UTF8, "application/json");
                var response = await _client.PostAsync($"{_baseUrl}/api/agent/register", content);
                if (!response.IsSuccessStatusCode) return null;
                var json = await response.Content.ReadAsStringAsync();
                var res = JsonSerializer.Deserialize<DeviceRegistrationResponse>(json, _jsonOpts);
                if (res?.DeviceToken != null) SetDeviceToken(res.DeviceToken);
                return res;
            }
            catch { return null; }
        }

        // ── SESSION ──────────────────────────────────────────────────────────

        public async Task<string?> StartSessionAsync(string employeeId, string deviceId)
        {
            try
            {
                var body = new StringContent(
                    JsonSerializer.Serialize(new { employeeId, deviceId }, _jsonOpts),
                    Encoding.UTF8, "application/json");
                var res = await _client.PostAsync($"{_baseUrl}/api/agent/session/start", body);
                if (!res.IsSuccessStatusCode) return null;
                var json = await res.Content.ReadAsStringAsync();
                using var doc = JsonDocument.Parse(json);
                return doc.RootElement.TryGetProperty("sessionId", out var sid) ? sid.GetString() : null;
            }
            catch { return null; }
        }

        public async Task<bool> EndSessionAsync(string sessionId, string employeeId, string deviceId, int activeSeconds, int idleSeconds)
        {
            try
            {
                var body = new StringContent(
                    JsonSerializer.Serialize(new { sessionId, employeeId, deviceId, activeSeconds, idleSeconds }, _jsonOpts),
                    Encoding.UTF8, "application/json");
                var res = await _client.PostAsync($"{_baseUrl}/api/agent/session/end", body);
                return res.IsSuccessStatusCode;
            }
            catch { return false; }
        }

        // ── HEARTBEAT ────────────────────────────────────────────────────────

        public async Task<bool> SendHeartbeatAsync(string deviceId)
        {
            try
            {
                var content = new StringContent(
                    JsonSerializer.Serialize(new { deviceId }, _jsonOpts),
                    Encoding.UTF8, "application/json");
                var res = await _client.PostAsync($"{_baseUrl}/api/agent/heartbeat", content);
                return res.IsSuccessStatusCode;
            }
            catch { return false; }
        }

        // ── CONFIG ───────────────────────────────────────────────────────────

        public async Task<AgentConfigResponse?> FetchConfigAsync()
        {
            try
            {
                var res = await _client.GetAsync($"{_baseUrl}/api/agent/config");
                if (!res.IsSuccessStatusCode) return null;
                var json = await res.Content.ReadAsStringAsync();
                return JsonSerializer.Deserialize<AgentConfigResponse>(json, _jsonOpts);
            }
            catch { return null; }
        }

        // ── TASKS ────────────────────────────────────────────────────────────

        public async Task<List<AgentTask>> FetchTasksAsync(string employeeId)
        {
            try
            {
                var res = await _client.GetAsync($"{_baseUrl}/api/agent/tasks?employeeId={Uri.EscapeDataString(employeeId)}");
                if (!res.IsSuccessStatusCode) return new List<AgentTask>();
                var json = await res.Content.ReadAsStringAsync();
                using var doc = JsonDocument.Parse(json);
                if (doc.RootElement.TryGetProperty("tasks", out var tasksEl))
                    return JsonSerializer.Deserialize<List<AgentTask>>(tasksEl.GetRawText(), _jsonOpts) ?? new List<AgentTask>();
            }
            catch { }
            return new List<AgentTask>();
        }

        // ── ACTIVITY EVENTS ──────────────────────────────────────────────────

        public async Task<bool> SendBatchActivityEventsAsync(List<ActivityEventItem> events)
        {
            if (events == null || events.Count == 0) return true;
            try
            {
                var content = new StringContent(
                    JsonSerializer.Serialize(new { events }, _jsonOpts),
                    Encoding.UTF8, "application/json");
                var res = await _client.PostAsync($"{_baseUrl}/api/agent/events", content);
                return res.IsSuccessStatusCode;
            }
            catch { return false; }
        }

        // ── SCREENSHOTS ──────────────────────────────────────────────────────

        public async Task<bool> UploadScreenshotAsync(string employeeId, string deviceId, string? sessionId, byte[] imageBytes, bool isIdle)
        {
            try
            {
                using var form = new MultipartFormDataContent();
                form.Add(new StringContent(employeeId), "employeeId");
                form.Add(new StringContent(deviceId), "deviceId");
                if (sessionId != null) form.Add(new StringContent(sessionId), "sessionId");
                form.Add(new StringContent(isIdle.ToString().ToLower()), "isIdle");
                form.Add(new StringContent(DateTime.UtcNow.ToString("o")), "capturedAt");

                var imageContent = new ByteArrayContent(imageBytes);
                imageContent.Headers.ContentType = MediaTypeHeaderValue.Parse("image/jpeg");
                form.Add(imageContent, "screenshot", $"screenshot-{DateTime.UtcNow.Ticks}.jpg");

                var res = await _client.PostAsync($"{_baseUrl}/api/screenshots/upload", form);
                return res.IsSuccessStatusCode;
            }
            catch { return false; }
        }
    }

    // ── RESPONSE MODELS ──────────────────────────────────────────────────────

    public class LoginResponse
    {
        public string? Token { get; set; }
        public LoginUser? User { get; set; }
    }

    public class LoginUser
    {
        public string Id { get; set; } = string.Empty;
        public string Name { get; set; } = string.Empty;
        public string Role { get; set; } = string.Empty;
        public string? EmployeeId { get; set; }
    }

    public class AgentTask
    {
        public string Id { get; set; } = string.Empty;
        public string Title { get; set; } = string.Empty;
        public string Status { get; set; } = string.Empty;
        public string Priority { get; set; } = string.Empty;
        public string? Deadline { get; set; }
        public int? TargetCount { get; set; }
        public string? TargetUnit { get; set; }
    }
}
