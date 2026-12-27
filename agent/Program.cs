using System;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using HRCWorkHub.Agent.Services;

namespace HRCWorkHub.Agent
{
    public class Program
    {
        public static void Main(string[] args)
        {
            CreateHostBuilder(args).Build().Run();
        }

        public static IHostBuilder CreateHostBuilder(string[] args) =>
            Host.CreateDefaultBuilder(args)
                .UseWindowsService(options =>
                {
                    options.ServiceName = "HRCWorkHubAgent";
                })
                .ConfigureAppConfiguration((ctx, config) =>
                {
                    config.AddJsonFile("appsettings.json", optional: true, reloadOnChange: false);
                    config.AddEnvironmentVariables(prefix: "HRC_");
                })
                .ConfigureServices((ctx, services) =>
                {
                    // Pass AGENT_PIN from config to environment so TrackingService can read it
                    var pin = ctx.Configuration["AgentPin"] ?? ctx.Configuration["AGENT_PIN"];
                    if (!string.IsNullOrWhiteSpace(pin))
                        System.Environment.SetEnvironmentVariable("AGENT_PIN", pin);

                    var apiUrl = ctx.Configuration["ApiUrl"] ?? ctx.Configuration["API_URL"];
                    if (!string.IsNullOrWhiteSpace(apiUrl))
                        System.Environment.SetEnvironmentVariable("HRC_API_URL", apiUrl);

                    services.AddHostedService<TrackingService>();
                });
    }
}
