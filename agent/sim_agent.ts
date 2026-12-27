import axios from 'axios';
import os from 'os';

const API_BASE = 'http://localhost:3001/api';

async function runAgentSimulator() {
  console.log('===================================================');
  console.log('🚀 HRC WorkHub Windows/Desktop Agent Running...');
  console.log(`   Host: ${os.hostname()} (${os.platform()} ${os.arch()})`);
  console.log(`   Target Server: ${API_BASE}`);
  console.log('===================================================\n');

  try {
    // 1. Fetch Employees from Server
    console.log('[1/4] Fetching employees for agent binding...');
    const eRes = await axios.get(`${API_BASE}/employees`, {
      headers: { Authorization: `Bearer ${await getOwnerToken()}` }
    });
    const employees = eRes.data.employees;
    if (!employees || employees.length === 0) {
      console.error('No employees found. Seed database first.');
      return;
    }

    const emp = employees[0]; // Rahul Sharma
    console.log(`✔ Binding Agent to Employee: ${emp.user.name} (${emp.employeeCode || 'UPF_BLR_Rahul_01'})`);

    // 2. Register Device
    console.log('[2/4] Registering device with API...');
    const regRes = await axios.post(`${API_BASE}/agent/register`, {
      userId: emp.userId,
      deviceName: `${os.hostname()}-WORK-PC`,
      deviceFingerprint: `FINGERPRINT-${emp.id}`,
      agentVersion: '1.0.4',
    });

    const { deviceId, deviceToken } = regRes.data;
    console.log(`✔ Registered Device ID: ${deviceId}`);
    console.log(`✔ Device Token Issued.`);

    const deviceApi = axios.create({
      baseURL: API_BASE,
      headers: { 'X-Device-Token': deviceToken },
    });

    // 3. Send Heartbeat
    console.log('[3/4] Sending initial heartbeat...');
    await deviceApi.post('/agent/heartbeat', { deviceId });
    console.log('✔ Heartbeat acknowledged by server.');

    // 4. Fetch Agent Config
    console.log('[4/4] Polling server configuration...');
    const cfgRes = await deviceApi.get('/agent/config');
    console.log(`✔ Config received: Idle Threshold = ${cfgRes.data.idleThresholdMinutes}m, Screenshot Interval = ${cfgRes.data.screenshotIntervalMinutes}m`);

    // 5. Start Session & Start Continuous Loop
    console.log('\n✅ Agent is now ACTIVE and running in background!');
    console.log('   - Sending 60s Heartbeats');
    console.log('   - Polling Active App & Domain context');
    console.log('   - Uploading Periodic Work Snapshots');
    console.log('   Press Ctrl+C to stop agent.\n');

    let cycle = 0;
    setInterval(async () => {
      cycle++;
      try {
        // Send Heartbeat
        await deviceApi.post('/agent/heartbeat', { deviceId });

        // Generate Live Telemetry Event
        const appNames = ['Chrome - Amazon Seller Central', 'Microsoft Excel', 'YouTube Studio', 'Slack Workspace', 'VS Code'];
        const currentApp = appNames[cycle % appNames.length];

        await deviceApi.post('/agent/events', {
          events: [
            {
              employeeId: emp.id,
              deviceId,
              eventType: 'app_change',
              appName: currentApp,
              domainContext: 'workhub.hrc.internal',
              occurredAt: new Date().toISOString(),
            }
          ]
        });

        console.log(`[${new Date().toLocaleTimeString()}] 🟢 Heartbeat & Telemetry Event Sent (${currentApp})`);
      } catch (err: any) {
        console.error(`[${new Date().toLocaleTimeString()}] ⚠️ Sync failed: ${err.message}`);
      }
    }, 10000); // Poll every 10 seconds for live demo

  } catch (err: any) {
    console.error('Agent startup error:', err.response?.data || err.message);
  }
}

async function getOwnerToken(): Promise<string> {
  const res = await axios.post(`${API_BASE}/auth/login`, { pin: '1234' });
  return res.data.token;
}

runAgentSimulator();
