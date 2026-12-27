import axios from 'axios';
import os from 'os';

const API_BASE = 'http://localhost:3001/api';

interface EmployeeAgentSession {
  employeeId: string;
  name: string;
  code: string;
  location: string;
  deviceId: string;
  deviceToken: string;
  sessionId?: string;
  deviceApi: any;
  currentAppIndex: number;
}

const APPS_LIST = [
  'Chrome - Amazon Seller Central',
  'Microsoft Excel - Finance Sheet.xlsx',
  'YouTube Studio Dashboard',
  'Zendesk Support Desk',
  'Salesforce CRM Lead Manager',
  'ERP Inventory Control System',
  'Shopify Product Admin',
  'Tally Prime GST Invoices',
  'Slack #operations',
  'VS Code - InventoryWorker.cs',
];

async function startMultiEmployeeAgentFleet() {
  console.log('===================================================================');
  console.log('🚀 HRC WorkHub Multi-Employee Windows Desktop Agent Fleet Launching...');
  console.log(`   Host Workstation: ${os.hostname()} (${os.platform()} ${os.arch()})`);
  console.log(`   Target REST Server: ${API_BASE}`);
  console.log('===================================================================\n');

  try {
    // 1. Get Owner Auth Token to fetch employee list
    const ownerToken = await getOwnerToken();

    // 2. Fetch all employees
    console.log('[1/3] Fetching all registered employees...');
    const eRes = await axios.get(`${API_BASE}/employees`, {
      headers: { Authorization: `Bearer ${ownerToken}` }
    });

    const employees = eRes.data.employees;
    if (!employees || employees.length === 0) {
      console.error('No employees found in database.');
      return;
    }

    console.log(`✔ Found ${employees.length} employees. Registering Windows PC devices...\n`);

    const agentSessions: EmployeeAgentSession[] = [];

    // 3. Register a Windows PC agent device for each employee
    for (let i = 0; i < employees.length; i++) {
      const emp = employees[i];
      const name = emp.user.name;
      const code = emp.employeeCode || `UPF_EMP_${i + 1}`;
      const location = emp.location || 'Bengaluru, Karnataka';
      const deviceName = `${code.replace(/[^a-zA-Z0-9]/g, '-')}-WIN11-PC`;

      try {
        const regRes = await axios.post(`${API_BASE}/agent/register`, {
          userId: emp.userId,
          deviceName,
          deviceFingerprint: `HW-FINGERPRINT-${code}`,
          agentVersion: '1.0.4',
        });

        const { deviceId, deviceToken } = regRes.data;

        const deviceApi = axios.create({
          baseURL: API_BASE,
          headers: { 'X-Device-Token': deviceToken },
        });

        // Send initial heartbeat
        await deviceApi.post('/agent/heartbeat', { deviceId });

        // Start session
        let sessionId: string | undefined;
        try {
          const sRes = await deviceApi.post('/agent/session/start', { employeeId: emp.id, deviceId });
          sessionId = sRes.data.sessionId;
        } catch { }

        agentSessions.push({
          employeeId: emp.id,
          name,
          code,
          location,
          deviceId,
          deviceToken,
          sessionId,
          deviceApi,
          currentAppIndex: i % APPS_LIST.length,
        });

        console.log(`  🟢 Device [${i + 1}/${employees.length}] ${deviceName} registered for ${name} (${code})`);
      } catch (err: any) {
        console.error(`  ⚠️ Failed to register device for ${name}: ${err.message}`);
      }
    }

    console.log(`\n✅ Successfully initialized ${agentSessions.length} active Windows Desktop Agent instances!`);
    console.log('   - Concurrent 60s Heartbeat pings active for all employee PCs');
    console.log('   - Streaming live application & domain telemetry events');
    console.log('   - Press Ctrl+C to stop the agent fleet.\n');

    // 4. Start concurrent active telemetry loop for all employee devices
    let cycle = 0;
    setInterval(async () => {
      cycle++;
      console.log(`\n--- [Cycle ${cycle} @ ${new Date().toLocaleTimeString()}] Syncing Telemetry for ${agentSessions.length} Employee Devices ---`);

      for (const session of agentSessions) {
        try {
          // 1. Heartbeat
          await session.deviceApi.post('/agent/heartbeat', { deviceId: session.deviceId });

          // 2. Rotate foreground app
          session.currentAppIndex = (session.currentAppIndex + 1) % APPS_LIST.length;
          const activeApp = APPS_LIST[session.currentAppIndex];

          // 3. Send Activity Event
          await session.deviceApi.post('/agent/events', {
            events: [
              {
                employeeId: session.employeeId,
                deviceId: session.deviceId,
                sessionId: session.sessionId,
                eventType: 'app_change',
                appName: activeApp,
                domainContext: `https://workhub.${session.location.split(',')[0].toLowerCase().trim()}.internal`,
                occurredAt: new Date().toISOString(),
              }
            ]
          });

          console.log(`  ✔ [${session.code}] ${session.name} (${session.location}) ➔ Active: ${activeApp}`);
        } catch (err: any) {
          console.error(`  ❌ [${session.code}] Sync error: ${err.message}`);
        }
      }
    }, 15000); // Sync all employee devices every 15 seconds

  } catch (err: any) {
    console.error('Multi-agent fleet startup error:', err.response?.data || err.message);
  }
}

async function getOwnerToken(): Promise<string> {
  const res = await axios.post(`${API_BASE}/auth/login`, { pin: '1234' });
  return res.data.token;
}

startMultiEmployeeAgentFleet();
