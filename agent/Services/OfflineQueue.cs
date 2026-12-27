using System;
using System.Collections.Generic;
using System.IO;
using System.Text.Json;
using HRCWorkHub.Agent.Models;

namespace HRCWorkHub.Agent.Services
{
    public class OfflineQueue
    {
        private readonly string _queueFilePath;
        private readonly object _lock = new object();

        public OfflineQueue()
        {
            string appData = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
            string folder = Path.Combine(appData, "HRCWorkHub", "Agent");
            Directory.CreateDirectory(folder);
            _queueFilePath = Path.Combine(folder, "offline_events_queue.json");
        }

        public void Enqueue(ActivityEventItem item)
        {
            lock (_lock)
            {
                var list = LoadQueue();
                list.Add(item);
                SaveQueue(list);
            }
        }

        public List<ActivityEventItem> DequeueAll()
        {
            lock (_lock)
            {
                var list = LoadQueue();
                SaveQueue(new List<ActivityEventItem>());
                return list;
            }
        }

        public int Count
        {
            get
            {
                lock (_lock)
                {
                    return LoadQueue().Count;
                }
            }
        }

        private List<ActivityEventItem> LoadQueue()
        {
            if (!File.Exists(_queueFilePath)) return new List<ActivityEventItem>();
            try
            {
                string json = File.ReadAllText(_queueFilePath);
                return JsonSerializer.Deserialize<List<ActivityEventItem>>(json) ?? new List<ActivityEventItem>();
            }
            catch
            {
                return new List<ActivityEventItem>();
            }
        }

        private void SaveQueue(List<ActivityEventItem> list)
        {
            try
            {
                string json = JsonSerializer.Serialize(list);
                File.WriteAllText(_queueFilePath, json);
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[Offline Queue Error] {ex.Message}");
            }
        }
    }
}
