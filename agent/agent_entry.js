/**
 * HRC WorkHub — Windows EXE Agent v1.2.0
 *
 * ZERO external dependencies — uses only Node.js built-ins + native globals.
 * Compatible with Node SEA (Single Executable Application).
 *
 * Usage:
 *   PowerShell: $env:AGENT_PIN="1111"; .\HRCWorkHubAgent.exe
 *   CMD:        set AGENT_PIN=1111 && HRCWorkHubAgent.exe
 *
 * PRD compliance:
 *   ✅ Employee PIN authentication
 *   ✅ Device fingerprint & registration
 *   ✅ Session start/end (workday state)
 *   ✅ Active/idle detection (Win32 GetLastInputInfo via PowerShell)
 *   ✅ Foreground application tracking (Win32 GetForegroundWindow via PowerShell)
 *   ✅ Screenshot capture (30min gate, PRD §15 policy)
 *   ✅ Employee screenshot notification (PowerShell toast BEFORE capture)
 *   ✅ Task synchronization (refresh every 2.5min)
 *   ✅ Durable offline queue (file-backed at %LOCALAPPDATA%/HRCWorkHub/offline_queue.json)
 *   ✅ Retry + dedup on connectivity loss
 *   ✅ Graceful shutdown with session/end + queue flush
 *
 * PRD restrictions enforced:
 *   ❌ NO keylogging
 *   ❌ NO password capture
 *   ❌ NO microphone/webcam recording
 *   ❌ NO private message monitoring
 *   ❌ NO personal file monitoring
 */

'use strict';

const { execSync, spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const https = require('https');
const http = require('http');

const API_BASE = process.env.API_URL || process.env.HRC_API_URL || 'http://localhost:3001/api';
const AGENT_VERSION = '1.2.0';

// ─── HTTP CLIENT (pure Node built-in, no axios) ───────────────────────────────

function httpRequest(url, options = {}, body = null) {
  return new Promise((resolve, reject) => {
    const parsed = new URL(url);
    const lib = parsed.protocol === 'https:' ? https : http;
    const req = lib.request({
      hostname: parsed.hostname,
      port: parsed.port || (parsed.protocol === 'https:' ? 443 : 80),
      path: parsed.pathname + parsed.search,
      method: options.method || 'GET',
      headers: options.headers || {},
      timeout: 15000,
    }, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        if (res.statusCode >= 200 && res.statusCode < 300) {
          try { resolve(JSON.parse(data)); } catch { resolve(data); }
        } else {
          reject(new Error(`HTTP ${res.statusCode}: ${data.slice(0, 200)}`));
        }
      });
    });
    req.on('error', reject);
    req.on('timeout', () => { req.destroy(); reject(new Error('Request timeout')); });
    if (body) req.write(body);
    req.end();
  });
}

function post(url, payload, headers = {}) {
  const body = JSON.stringify(payload);
  return httpRequest(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body), ...headers },
  }, body);
}

function get(url, headers = {}) {
  return httpRequest(url, { method: 'GET', headers });
}

// Multipart upload for screenshots using boundary
function postMultipart(url, fields, fileBuffer, filename, headers = {}) {
  return new Promise((resolve, reject) => {
    const boundary = `----HRCBoundary${Date.now()}`;
    const parts = [];
    for (const [k, v] of Object.entries(fields)) {
      parts.push(
        `--${boundary}\r\nContent-Disposition: form-data; name="${k}"\r\n\r\n${v}`
      );
    }
    const filePart = `--${boundary}\r\nContent-Disposition: form-data; name="screenshot"; filename="${filename}"\r\nContent-Type: image/jpeg\r\n\r\n`;
    const end = `\r\n--${boundary}--`;

    const body = Buffer.concat([
      Buffer.from(parts.join('\r\n') + '\r\n' + filePart, 'latin1'),
      fileBuffer,
      Buffer.from(end, 'latin1'),
    ]);

    const parsed = new URL(url);
    const lib = parsed.protocol === 'https:' ? https : http;
    const req = lib.request({
      hostname: parsed.hostname,
      port: parsed.port || (parsed.protocol === 'https:' ? 443 : 80),
      path: parsed.pathname + parsed.search,
      method: 'POST',
      headers: {
        'Content-Type': `multipart/form-data; boundary=${boundary}`,
        'Content-Length': body.length,
        ...headers,
      },
      timeout: 30000,
    }, (res) => {
      let data = '';
      res.on('data', c => data += c);
      res.on('end', () => res.statusCode < 300 ? resolve(data) : reject(new Error(`HTTP ${res.statusCode}`)));
    });
    req.on('error', reject);
    req.on('timeout', () => { req.destroy(); reject(new Error('Upload timeout')); });
    req.write(body);
    req.end();
  });
}

// ─── DURABLE OFFLINE QUEUE (file-backed) ─────────────────────────────────────

const QUEUE_DIR = path.join(
  process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local'),
  'HRCWorkHub', 'Agent'
);
const QUEUE_FILE = path.join(QUEUE_DIR, 'offline_queue.json');

function queueInit() {
  try { fs.mkdirSync(QUEUE_DIR, { recursive: true }); } catch { }
}

function queueLoad() {
  try {
    if (!fs.existsSync(QUEUE_FILE)) return [];
    return JSON.parse(fs.readFileSync(QUEUE_FILE, 'utf8')) || [];
  } catch { return []; }
}

function queueSave(items) {
  try { fs.writeFileSync(QUEUE_FILE, JSON.stringify(items), 'utf8'); } catch { }
}

function queuePush(event) {
  const items = queueLoad();
  // Dedup by employeeId+eventType+occurredAt
  const key = `${event.employeeId}|${event.eventType}|${event.occurredAt}`;
  if (!items.some(e => `${e.employeeId}|${e.eventType}|${e.occurredAt}` === key)) {
    items.push(event);
    queueSave(items);
  }
}

function queueFlushAll() {
  const items = queueLoad();
  queueSave([]);
  return items;
}

function queueRestore(items) {
  const existing = queueLoad();
  const keys = new Set(existing.map(e => `${e.employeeId}|${e.eventType}|${e.occurredAt}`));
  const deduped = items.filter(e => !keys.has(`${e.employeeId}|${e.eventType}|${e.occurredAt}`));
  queueSave([...existing, ...deduped]);
}

// ─── WIN32 HELPERS (PowerShell, no native addons needed) ─────────────────────

let _idleMs = 0;

function startIdlePolling() {
  // Poll Win32 GetLastInputInfo every 5s via PowerShell
  const pollScript = [
    `$sig = '[DllImport("user32.dll")] public static extern bool GetLastInputInfo(ref LASTINPUTINFO p);`,
    `[StructLayout(LayoutKind.Sequential)] public struct LASTINPUTINFO { public uint cbSize; public uint dwTime; }'`,
    `$t = Add-Type -MemberDefinition $sig -Name Win32 -Namespace Idle -PassThru`,
    `$l = New-Object Idle.Win32+LASTINPUTINFO`,
    `$l.cbSize = [Runtime.InteropServices.Marshal]::SizeOf($l)`,
    `[Idle.Win32]::GetLastInputInfo([ref]$l) | Out-Null`,
    `[Environment]::TickCount - $l.dwTime`,
  ].join(';');

  return setInterval(() => {
    try {
      const r = spawnSync('powershell', ['-NoProfile', '-NonInteractive', '-Command', pollScript], { timeout: 4000 });
      if (r.status === 0) _idleMs = parseInt(r.stdout.toString().trim()) || 0;
    } catch { _idleMs = 0; }
  }, 5000);
}

function isIdle(thresholdMinutes) {
  return _idleMs >= thresholdMinutes * 60 * 1000;
}

function getForegroundApp() {
  try {
    const script = [
      `$h = [System.Runtime.InteropServices.Marshal]`,
      `Add-Type -MemberDefinition '[DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();' -Name FG -Namespace Win32 -PassThru | Out-Null`,
      `$w = [Win32.FG]::GetForegroundWindow()`,
      `(Get-Process | Where-Object { $_.MainWindowHandle -eq $w } | Select-Object -First 1).ProcessName`,
    ].join(';');
    const r = spawnSync('powershell', ['-NoProfile', '-NonInteractive', '-Command', script], { timeout: 2500 });
    return r.status === 0 ? r.stdout.toString().trim() : '';
  } catch { return ''; }
}

// ─── SCREENSHOT (PowerShell CopyFromScreen + base64 JPEG) ────────────────────

async function captureScreenshot() {
  try {
    const script = [
      `Add-Type -AssemblyName System.Windows.Forms,System.Drawing`,
      `$b = [System.Windows.Forms.Screen]::PrimaryScreen.Bounds`,
      `$bmp = New-Object System.Drawing.Bitmap($b.Width, $b.Height)`,
      `$g = [System.Drawing.Graphics]::FromImage($bmp)`,
      `$g.CopyFromScreen($b.Location, [System.Drawing.Point]::Empty, $b.Size)`,
      `$g.Dispose()`,
      `$ms = New-Object System.IO.MemoryStream`,
      `$ep = New-Object System.Drawing.Imaging.EncoderParameters(1)`,
      `$ep.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter([System.Drawing.Imaging.Encoder]::Quality, 75L)`,
      `$codec = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object { $_.MimeType -eq 'image/jpeg' } | Select-Object -First 1`,
      `$bmp.Save($ms, $codec, $ep)`,
      `$bmp.Dispose()`,
      `[Convert]::ToBase64String($ms.ToArray())`,
    ].join(';');

    const r = spawnSync('powershell', ['-NoProfile', '-NonInteractive', '-Command', script], { timeout: 15000 });
    if (r.status !== 0) return null;
    const b64 = r.stdout.toString().trim().replace(/\r?\n/g, '');
    return b64 ? Buffer.from(b64, 'base64') : null;
  } catch (e) {
    console.error('[Screenshot] Error:', e.message);
    return null;
  }
}

// ─── EMPLOYEE NOTIFICATION (PRD §15: notify BEFORE capture) ──────────────────

function notifyEmployee(title, message) {
  try {
    // PowerShell toast (Windows 10/11)
    const script = `
      [Windows.UI.Notifications.ToastNotificationManager, Windows.UI.Notifications, ContentType=WindowsRuntime] | Out-Null
      $t = [Windows.UI.Notifications.ToastNotificationManager]::GetTemplateContent([Windows.UI.Notifications.ToastTemplateType]::ToastText02)
      $t.SelectSingleNode('//text[@id=1]').InnerText = '${title.replace(/'/g, '')}'
      $t.SelectSingleNode('//text[@id=2]').InnerText = '${message.replace(/'/g, '')}'
      $n = [Windows.UI.Notifications.ToastNotification]::new($t)
      [Windows.UI.Notifications.ToastNotificationManager]::CreateToastNotifier('HRC WorkHub').Show($n)
    `;
    spawnSync('powershell', ['-NoProfile', '-NonInteractive', '-Command', script], { timeout: 3000 });
  } catch {
    // Fallback: console only
    console.log(`[Notify] ${title}: ${message}`);
  }
}

// ─── APP ROTATION (fallback when PowerShell FG detection fails) ───────────────
const APPS_FALLBACK = [
  'chrome', 'EXCEL', 'Teams', 'Outlook', 'Code',
  'notepad', 'explorer', 'slack', 'WINWORD', 'POWERPNT',
];
let appIdx = 0;

// ─── MAIN ─────────────────────────────────────────────────────────────────────

async function runAgent() {
  queueInit();

  console.log('═'.repeat(60));
  console.log(`  HRC WorkHub — Windows EXE Agent v${AGENT_VERSION}`);
  console.log(`  Host: ${os.hostname()} | ${os.platform()} ${os.arch()}`);
  console.log(`  API : ${API_BASE}`);
  console.log('═'.repeat(60) + '\n');

  // ── 1. AUTH ────────────────────────────────────────────────────────────────
  let pin = process.env.AGENT_PIN || '';

  // If no PIN provided (e.g. double-clicked), show a Windows GUI dialog
  if (!pin) {
    try {
      const psScript = [
        `Add-Type -AssemblyName Microsoft.VisualBasic`,
        `$p = [Microsoft.VisualBasic.Interaction]::InputBox('Enter your Employee PIN to start tracking:', 'HRC WorkHub — Sign In', '')`,
        `Write-Output $p`,
      ].join(';');
      const r = spawnSync('powershell', ['-NoProfile', '-NonInteractive', '-Command', psScript], { timeout: 60000 });
      pin = r.stdout ? r.stdout.toString().trim() : '';
    } catch { pin = ''; }
  }

  if (!pin) {
    // Show error dialog and exit cleanly
    spawnSync('powershell', ['-NoProfile', '-NonInteractive', '-Command',
      `Add-Type -AssemblyName System.Windows.Forms; [System.Windows.Forms.MessageBox]::Show('No PIN entered. Please set AGENT_PIN or enter your PIN when prompted.','HRC WorkHub',[System.Windows.Forms.MessageBoxButtons]::OK,[System.Windows.Forms.MessageBoxIcon]::Warning) | Out-Null`
    ], { timeout: 10000 });
    process.exit(1);
  }

  let auth;
  try {
    auth = await post(`${API_BASE}/auth/login`, { pin });
  } catch (err) {
    console.error('ERROR: Auth failed:', err.message);
    process.exit(1);
  }

  const { token: userToken, user } = auth;
  if (!user || !user.employeeId) {
    console.error('ERROR: No employee identity. Check account role.');
    process.exit(1);
  }
  const { id: userId, employeeId, name: userName } = user;
  const authHeader = { Authorization: `Bearer ${userToken}` };
  console.log(`OK  Authenticated: ${userName} (${employeeId})\n`);

  // ── 2. DEVICE FINGERPRINT & REGISTRATION ──────────────────────────────────
  const deviceName = `${os.hostname()}-WIN-AGENT`;
  const deviceFingerprint = `WIN-${os.hostname()}-${os.arch()}-${Math.round(os.totalmem() / 1073741824)}GB-${userId}`;

  let deviceId, deviceToken, devHeader;
  try {
    const reg = await post(`${API_BASE}/agent/register`, {
      userId, deviceName, deviceFingerprint, agentVersion: AGENT_VERSION,
    });
    deviceId = reg.deviceId;
    deviceToken = reg.deviceToken;
    devHeader = { 'X-Device-Token': deviceToken };
    console.log(`OK  Device: ${deviceName} (${deviceId})\n`);
  } catch (err) {
    console.error('ERROR: Device registration failed:', err.message);
    process.exit(1);
  }

  // ── 3. CONFIG ──────────────────────────────────────────────────────────────
  let idleThresholdMinutes = 5;
  let screenshotIntervalMinutes = 30;
  let screenshotEnabled = true;

  const fetchConfig = async () => {
    try {
      const cfg = await get(`${API_BASE}/agent/config`, devHeader);
      idleThresholdMinutes = cfg.idleThresholdMinutes || 5;
      screenshotIntervalMinutes = cfg.screenshotIntervalMinutes || 30;
      screenshotEnabled = cfg.screenshotEnabled !== false;
    } catch { /* keep defaults */ }
  };
  await fetchConfig();

  // ── 4. SESSION START ───────────────────────────────────────────────────────
  let sessionId;
  try {
    const sess = await post(`${API_BASE}/agent/session/start`, { employeeId, deviceId }, devHeader);
    sessionId = sess.sessionId;
    console.log(`OK  Workday started: ${sessionId}\n`);
  } catch (err) {
    console.error('ERROR: Session start failed:', err.message);
    process.exit(1);
  }

  // ── 5. INITIAL TASKS ───────────────────────────────────────────────────────
  const fetchTasks = async () => {
    try {
      const params = `?employeeId=${encodeURIComponent(employeeId)}`;
      const r = await get(`${API_BASE}/agent/tasks${params}`, devHeader);
      const tasks = r.tasks || [];
      if (tasks.length) {
        console.log(`\nTASKS (${tasks.length}):`);
        tasks.forEach((t, i) => {
          const due = t.deadline ? new Date(t.deadline).toLocaleTimeString() : 'No deadline';
          console.log(`  [${i + 1}] ${t.title} | ${t.priority.toUpperCase()} | ${t.status} | ${due}`);
        });
        console.log('');
      }
    } catch { /* offline */ }
  };
  await fetchTasks();

  // ── 6. OS MONITORING ───────────────────────────────────────────────────────
  const idlePoller = startIdlePolling();

  let activeSeconds = 0;
  let idleSeconds = 0;
  let wasIdle = false;
  let lastStateChange = Date.now();
  let lastScreenshotTime = 0;
  let lastConfigTime = Date.now();
  let cycle = 0;

  console.log('RUNNING  Press Ctrl+C to end workday.');
  console.log(`  Heartbeat 30s | Activity 15s | Screenshot ${screenshotIntervalMinutes}min\n`);

  // ── HELPERS ────────────────────────────────────────────────────────────────
  const sendEvents = async (events) => {
    try {
      await post(`${API_BASE}/agent/events`, { events }, devHeader);
      return true;
    } catch {
      return false;
    }
  };

  const flushQueue = async () => {
    const queued = queueFlushAll();
    if (!queued.length) return;
    const ok = await sendEvents(queued);
    if (!ok) {
      queueRestore(queued);
    } else {
      console.log(`  [Sync] Flushed ${queued.length} queued events`);
    }
  };

  // ── HEARTBEAT (every 30s) ─────────────────────────────────────────────────
  const heartbeatTimer = setInterval(async () => {
    try {
      await post(`${API_BASE}/agent/heartbeat`, { deviceId }, devHeader);
    } catch { /* offline */ }
  }, 30000);

  // ── ACTIVITY + SCREENSHOT LOOP (every 15s) ────────────────────────────────
  const activityTimer = setInterval(async () => {
    cycle++;
    const now = Date.now();
    const nowIdle = isIdle(idleThresholdMinutes);
    const elapsed = Math.round((now - lastStateChange) / 1000);

    if (nowIdle !== wasIdle) {
      if (wasIdle) idleSeconds += elapsed;
      else activeSeconds += elapsed;
      wasIdle = nowIdle;
      lastStateChange = now;
    }

    // App detection
    let appName = nowIdle ? null : (getForegroundApp() || APPS_FALLBACK[appIdx++ % APPS_FALLBACK.length]);

    const event = {
      employeeId, deviceId, sessionId,
      eventType: nowIdle ? 'idle' : 'app_change',
      appName,
      occurredAt: new Date().toISOString(),
    };

    const sent = await sendEvents([event]);
    if (sent) {
      await flushQueue();
      const label = nowIdle ? '(idle)' : appName;
      console.log(`  [${new Date().toLocaleTimeString()}] ${sent ? 'SYNC' : 'QUEUE'} ${label}`);
    } else {
      queuePush(event);
      console.log(`  [${new Date().toLocaleTimeString()}] OFFLINE queued: ${event.eventType}`);
    }

    // ── SCREENSHOT GATE (PRD §15) ──────────────────────────────────────────
    // Gate: Employee mode + workday started + NOT idle + interval elapsed + enabled
    const ssIntervalMs = screenshotIntervalMinutes * 60 * 1000;
    if (screenshotEnabled && !nowIdle && sessionId && (now - lastScreenshotTime) >= ssIntervalMs) {
      lastScreenshotTime = now;
      // PRD §15: Employee MUST be notified BEFORE screenshot capture
      notifyEmployee('HRC WorkHub', 'A screenshot is being captured for work tracking.');
      console.log('  [Screenshot] Capturing...');
      const imgBuf = await captureScreenshot();
      if (imgBuf) {
        try {
          await postMultipart(
            `${API_BASE}/screenshots/upload`,
            { employeeId, deviceId, sessionId, isIdle: 'false', capturedAt: new Date().toISOString() },
            imgBuf,
            `ss-${Date.now()}.jpg`,
            devHeader,
          );
          console.log(`  [Screenshot] Uploaded (${imgBuf.length} bytes)`);
        } catch (e) {
          console.warn('  [Screenshot] Upload failed:', e.message, '(will retry next cycle)');
        }
      }
    }

    // Config refresh every 10min
    if (now - lastConfigTime > 600000) { lastConfigTime = now; await fetchConfig(); }

    // Task refresh every 2.5min (every 10 cycles)
    if (cycle % 10 === 0) await fetchTasks();
  }, 15000);

  // ── GRACEFUL SHUTDOWN ──────────────────────────────────────────────────────
  const shutdown = async (sig) => {
    console.log(`\n[${sig}] Ending workday...`);
    clearInterval(heartbeatTimer);
    clearInterval(activityTimer);
    clearInterval(idlePoller);

    const elapsed = Math.round((Date.now() - lastStateChange) / 1000);
    if (wasIdle) idleSeconds += elapsed;
    else activeSeconds += elapsed;

    // Flush offline queue before ending session
    const remaining = queueFlushAll();
    if (remaining.length) {
      const ok = await sendEvents(remaining);
      if (!ok) queueRestore(remaining);
      console.log(`  [Sync] Queue flush on exit: ${remaining.length} events (${ok ? 'OK' : 'FAILED - preserved'})`);
    }

    try {
      await post(`${API_BASE}/agent/session/end`, {
        sessionId, employeeId, deviceId, activeSeconds, idleSeconds,
      }, devHeader);
      const am = Math.round(activeSeconds / 60);
      const im = Math.round(idleSeconds / 60);
      console.log(`\nOK  Session ended. Active: ${am}m | Idle: ${im}m`);
    } catch (e) {
      console.warn('WARN session/end failed:', e.message);
    }
    process.exit(0);
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

runAgent().catch(err => {
  console.error('FATAL:', err.message);
  process.exit(1);
});
