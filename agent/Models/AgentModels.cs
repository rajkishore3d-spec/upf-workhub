using System;
using System.Collections.Generic;

namespace HRCWorkHub.Agent.Models
{
    public enum WorkMode
    {
        None,
        Employee,
        Owner
    }

    public enum WorkdayState
    {
        NotStarted,
        Started,
        Ended
    }

    public class DeviceRegistrationRequest
    {
        public string DeviceName { get; set; } = string.Empty;
        public string DeviceFingerprint { get; set; } = string.Empty;
        public string AgentVersion { get; set; } = "1.0.4";
        public string UserId { get; set; } = string.Empty;
    }

    public class DeviceRegistrationResponse
    {
        public string DeviceId { get; set; } = string.Empty;
        public string DeviceToken { get; set; } = string.Empty;
    }

    public class AgentConfigResponse
    {
        public int IdleThresholdMinutes { get; set; } = 5;
        public int ScreenshotIntervalMinutes { get; set; } = 30;
        public bool ScreenshotEnabled { get; set; } = true;
        public string WorkingHoursStart { get; set; } = "09:00";
        public string WorkingHoursEnd { get; set; } = "18:00";
        public int ScreenshotRetentionDays { get; set; } = 30;
    }

    public class ActivityEventItem
    {
        public string EmployeeId { get; set; } = string.Empty;
        public string DeviceId { get; set; } = string.Empty;
        public string? SessionId { get; set; }
        public string EventType { get; set; } = "app_change"; // app_change, idle, active, lock, unlock, sleep, wake, shutdown
        public string? AppName { get; set; }
        public string? DomainContext { get; set; }
        public DateTime OccurredAt { get; set; } = DateTime.UtcNow;
    }

    public class BatchActivityEventsRequest
    {
        public List<ActivityEventItem> Events { get; set; } = new();
    }
}
