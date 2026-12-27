// UPF WorkHub Employee Agent. Author: Raj Kishore, Corvus Studio.
'use strict';

const { app, BrowserWindow, Tray, Menu, ipcMain, nativeImage, shell, desktopCapturer, powerMonitor } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const https = require('https');
const http = require('http');
const { execFile } = require('child_process');

// ─── CONFIG ──────────────────────────────────────────────────────────────────
const API_BASE = process.env.HRC_API_URL || process.env.API_URL || 'http://localhost:3001/api';
const AGENT_VERSION = '1.2.1';

// ─── ASYNC POWERSHELL (never blocks the main process) ────────────────────────
// Script is passed base64-encoded (-EncodedCommand) so no quoting/injection issues;
// dynamic values go through environment variables.
function runPS(script, { timeout = 4000, env = {} } = {}) {
  return new Promise((resolve) => {
    try {
      execFile('powershell', [
        '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass',
        '-EncodedCommand', Buffer.from(script, 'utf16le').toString('base64'),
      ], { timeout, windowsHide: true, maxBuffer: 64 * 1024 * 1024, env: { ...process.env, ...env } },
      (err, stdout) => resolve(err ? null : String(stdout)));
    } catch { resolve(null); }
  });
}
const isDev = !app.isPackaged;

// ─── HTTP CLIENT (no axios needed) ───────────────────────────────────────────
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
      res.on('data', c => data += c);
      res.on('end', () => {
        if (res.statusCode >= 200 && res.statusCode < 300) {
          try { resolve(JSON.parse(data)); } catch { resolve(data); }
        } else {
          reject(new Error(`HTTP ${res.statusCode}: ${data.slice(0, 200)}`));
        }
      });
    });
    req.on('error', reject);
    req.on('timeout', () => { req.destroy(); reject(new Error('Timeout')); });
    if (body) req.write(body);
    req.end();
  });
}
function post(url, payload, headers = {}) {
  const body = JSON.stringify(payload);
  return httpRequest(url, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body), ...headers } }, body);
}
function get(url, headers = {}) {
  return httpRequest(url, { method: 'GET', headers });
}


// ─── OFFLINE QUEUE ────────────────────────────────────────────────────────────
const QUEUE_FILE = path.join(app.getPath('userData'), 'offline_queue.json');
function queueLoad() { try { return JSON.parse(fs.readFileSync(QUEUE_FILE, 'utf8')) || []; } catch { return []; } }
function queueSave(items) { try { fs.writeFileSync(QUEUE_FILE, JSON.stringify(items)); } catch { } }
function queuePush(ev) {
  const items = queueLoad();
  const key = `${ev.employeeId}|${ev.eventType}|${ev.occurredAt}`;
  if (!items.some(e => `${e.employeeId}|${e.eventType}|${e.occurredAt}` === key)) { items.push(ev); queueSave(items); }
}
function queueFlush() { const items = queueLoad(); queueSave([]); return items; }
function queueRestore(items) { const ex = queueLoad(); const keys = new Set(ex.map(e => `${e.employeeId}|${e.eventType}|${e.occurredAt}`)); queueSave([...ex, ...items.filter(e => !keys.has(`${e.employeeId}|${e.eventType}|${e.occurredAt}`))]); }

// ─── IDLE DETECTION (native, no child process) ────────────────────────────────
function isIdle(mins) {
  try { return powerMonitor.getSystemIdleTime() >= mins * 60; } catch { return false; }
}

// Foreground app name via async PowerShell (PID of foreground window -> process name)
const FG_SCRIPT = `Add-Type -Namespace W32 -Name FG -MemberDefinition '[DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow(); [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint p);'
$w=[W32.FG]::GetForegroundWindow();$p=[uint32]0;[void][W32.FG]::GetWindowThreadProcessId($w,[ref]$p)
(Get-Process -Id $p -ErrorAction SilentlyContinue).ProcessName`;
async function getForegroundApp() {
  const out = await runPS(FG_SCRIPT, { timeout: 5000 });
  return out ? out.trim() : '';
}

// A thumbnail that is (almost) entirely black = protected/blank window (e.g. GPU overlays)
function isBlankImage(img) {
  try {
    const bmp = img.toBitmap(); // BGRA
    const step = Math.max(4, Math.floor(bmp.length / 4 / 2000)) * 4;
    for (let i = 0; i < bmp.length; i += step) {
      if (bmp[i] > 12 || bmp[i + 1] > 12 || bmp[i + 2] > 12) return false;
    }
    return true;
  } catch { return false; }
}

// Capture ALL open windows + full screen, returns array of { imgBuf, appName, title }
async function captureAllScreenshots() {
  const results = [];
  try {
    // Get all window sources + screens
    const sources = await desktopCapturer.getSources({
      types: ['window', 'screen'],
      thumbnailSize: { width: 1920, height: 1080 },
      fetchWindowIcons: false,
    });
    for (const src of sources) {
      const img = src.thumbnail;
      if (!img || img.isEmpty() || isBlankImage(img)) continue;
      const buf = img.toJPEG(75);
      // Skip empty / blank thumbnails (< 5KB = blank window)
      if (!buf || buf.length < 5000) continue;
      const isScreen = src.id.startsWith('screen:');
      const title = src.name || (isScreen ? 'Full Screen' : 'Window');
      const appName = isScreen ? 'Full Screen' : title.split(' - ').pop() || title;
      results.push({ imgBuf: buf, appName, title });
    }
  } catch (e) {
    console.error('[captureAllScreenshots native error]', e);
  }
  // Fallback: full screen via powershell if nothing captured
  if (results.length === 0) {
    try {
      const script = `Add-Type -AssemblyName System.Windows.Forms,System.Drawing;$b=[System.Windows.Forms.Screen]::PrimaryScreen.Bounds;$bmp=New-Object System.Drawing.Bitmap($b.Width,$b.Height);$g=[System.Drawing.Graphics]::FromImage($bmp);$g.CopyFromScreen($b.Location,[System.Drawing.Point]::Empty,$b.Size);$g.Dispose();$ms=New-Object System.IO.MemoryStream;$ep=New-Object System.Drawing.Imaging.EncoderParameters(1);$ep.Param[0]=New-Object System.Drawing.Imaging.EncoderParameter([System.Drawing.Imaging.Encoder]::Quality,75L);$codec=[System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders()|Where-Object{$_.MimeType -eq 'image/jpeg'}|Select-Object -First 1;$bmp.Save($ms,$codec,$ep);$bmp.Dispose();[Convert]::ToBase64String($ms.ToArray())`;
      const out = await runPS(script, { timeout: 15000 });
      const b64 = out ? out.trim().replace(/\r?\n/g, '') : '';
      if (b64) results.push({ imgBuf: Buffer.from(b64, 'base64'), appName: 'Full Screen', title: 'Full Screen' });
    } catch { }
  }
  return results;
}

async function uploadScreenshot(imgBuf, appName, isIdle = false) {
  const boundary = `----HRCBoundary${Date.now()}`;
  const fields = {
    employeeId: agentState.employeeId,
    deviceId: agentState.deviceId,
    sessionId: agentState.sessionId,
    isIdle: isIdle ? 'true' : 'false',
    capturedAt: new Date().toISOString(),
    appName: appName || 'Unknown',
  };
  const parts = Object.entries(fields)
    .map(([k, v]) => `--${boundary}\r\nContent-Disposition: form-data; name="${k}"\r\n\r\n${v}`)
    .join('\r\n');
  const body = Buffer.concat([
    Buffer.from(parts + '\r\n' + `--${boundary}\r\nContent-Disposition: form-data; name="screenshot"; filename="ss.jpg"\r\nContent-Type: image/jpeg\r\n\r\n`, 'latin1'),
    imgBuf,
    Buffer.from(`\r\n--${boundary}--`, 'latin1')
  ]);
  await httpRequest(
    `${agentState.apiBase}/screenshots/upload`,
    {
      method: 'POST',
      headers: {
        'Content-Type': `multipart/form-data; boundary=${boundary}`,
        'Content-Length': body.length,
        'X-Device-Token': agentState.deviceToken
      }
    },
    body
  );
}

// Fire-and-forget toast; values passed via env vars (no string interpolation into the script)
function notifyEmployee(title, msg) {
  runPS(
    `[Windows.UI.Notifications.ToastNotificationManager,Windows.UI.Notifications,ContentType=WindowsRuntime]|Out-Null;$t=[Windows.UI.Notifications.ToastNotificationManager]::GetTemplateContent([Windows.UI.Notifications.ToastTemplateType]::ToastText02);$t.SelectSingleNode('//text[@id=1]').InnerText=$env:HRC_TOAST_TITLE;$t.SelectSingleNode('//text[@id=2]').InnerText=$env:HRC_TOAST_MSG;$n=[Windows.UI.Notifications.ToastNotification]::new($t);[Windows.UI.Notifications.ToastNotificationManager]::CreateToastNotifier('HRC WorkHub').Show($n)`,
    { timeout: 8000, env: { HRC_TOAST_TITLE: String(title), HRC_TOAST_MSG: String(msg) } }
  );
}

async function triggerAllScreenshots(isIdle = false) {
  if (!agentState.running || !agentState.sessionId || !agentState.deviceToken) return;
  agentState.lastScreenshot = Date.now();
  notifyEmployee('HRC WorkHub', 'A work snapshot is being captured.');
  const shots = await captureAllScreenshots();
  console.log(`[Screenshots] Capturing ${shots.length} window(s)`);
  for (const { imgBuf, appName } of shots) {
    try {
      await uploadScreenshot(imgBuf, appName, isIdle);
      console.log(`Screenshot uploaded: ${appName}`);
    } catch (err) {
      console.error(`[Screenshot Upload Error] ${appName}:`, err);
    }
  }
}

// Poll SSE stream for owner commands (remote_capture, etc.)
let commandPollTimer = null;
function startCommandPoll() {
  if (commandPollTimer) clearInterval(commandPollTimer);
  commandPollTimer = setInterval(async () => {
    if (!agentState.running || !agentState.deviceToken) return;
    try {
      const result = await get(
        `${agentState.apiBase}/agent/commands?employeeId=${agentState.employeeId}`,
        { 'X-Device-Token': agentState.deviceToken }
      );
      if (result && result.remoteCaptureRequested) {
        agentState.pendingRemoteCapture = false;
        triggerAllScreenshots(isIdle(5)); // capture right away
      }
    } catch { }
  }, 5000); // check every 5 seconds
}

// ─── AGENT STATE ──────────────────────────────────────────────────────────────
let agentState = {
  running: false,
  employeeName: '',
  employeeId: '',
  sessionId: '',
  deviceId: '',
  deviceToken: '',
  activeSeconds: 0,
  idleSeconds: 0,
  lastTick: Date.now(),   // wall-clock time up to which active/idle seconds are accounted
  wasIdle: false,
  lastScreenshot: 0,
  cycle: 0,
  cycleBusy: false,
  heartbeatTimer: null,
  activityTimer: null,
  apiBase: API_BASE,
};

// Add real elapsed wall-clock time since the last accounting point to the current state bucket.
function accountTime(now = Date.now()) {
  const delta = Math.max(0, Math.round((now - agentState.lastTick) / 1000));
  if (agentState.wasIdle) agentState.idleSeconds += delta; else agentState.activeSeconds += delta;
  agentState.lastTick = now;
}

async function sendEvents(events) {
  try {
    await post(`${agentState.apiBase}/agent/events`, { events }, { 'X-Device-Token': agentState.deviceToken });
    return true;
  } catch { return false; }
}

async function flushOfflineQueue() {
  const queued = queueFlush();
  if (!queued.length) return;
  const ok = await sendEvents(queued);
  if (!ok) queueRestore(queued);
}

async function startAgent({ pin, apiUrl }) {
  if (agentState.running) return { ok: false, error: 'Already running' };
  const base = apiUrl || API_BASE;
  agentState.apiBase = base;

  // Auth
  let auth;
  try {
    auth = await post(`${base}/auth/login`, { pin });
  } catch (e) {
    return { ok: false, error: e.message };
  }
  if (!auth.user?.employeeId) return { ok: false, error: 'No employee identity' };

  const { token, user } = auth;
  agentState.employeeName = user.name;
  agentState.employeeId = user.employeeId;

  // Device register
  const deviceName = `${os.hostname()}-WIN-AGENT`;
  const deviceFingerprint = `WIN-${os.hostname()}-${os.arch()}-${Math.round(os.totalmem() / 1073741824)}GB-${user.id}`;
  let reg;
  try {
    reg = await post(`${base}/agent/register`, { userId: user.id, deviceName, deviceFingerprint, agentVersion: AGENT_VERSION });
  } catch (e) {
    return { ok: false, error: `Device register: ${e.message}` };
  }
  agentState.deviceId = reg.deviceId;
  agentState.deviceToken = reg.deviceToken;

  // Fetch server config
  try {
    const cfg = await get(`${base}/agent/config`, { 'X-Device-Token': agentState.deviceToken });
    if (cfg) {
      agentState.screenshotIntervalMinutes = cfg.screenshotIntervalMinutes || 30;
      agentState.screenshotEnabled = cfg.screenshotEnabled !== false;
    }
  } catch { }

  // Session start
  let sess;
  try {
    sess = await post(`${base}/agent/session/start`, { employeeId: agentState.employeeId, deviceId: agentState.deviceId }, { 'X-Device-Token': agentState.deviceToken });
  } catch (e) {
    return { ok: false, error: `Session start: ${e.message}` };
  }
  agentState.sessionId = sess.sessionId;
  agentState.running = true;
  agentState.activeSeconds = sess.activeSeconds || 0;
  agentState.idleSeconds = sess.idleSeconds || 0;
  agentState.lastTick = Date.now();
  agentState.wasIdle = false;
  agentState.lastScreenshot = 0;
  agentState.cycle = 0;
  agentState.cycleBusy = false;
  agentState.pendingRemoteCapture = false;

  // Trigger initial login snapshot immediately (all windows)
  triggerAllScreenshots(false);

  // Poll SSE for commands from owner (remote_capture etc.)
  startCommandPoll();

  // Heartbeat
  agentState.heartbeatTimer = setInterval(async () => {
    try { await post(`${base}/agent/heartbeat`, { deviceId: agentState.deviceId }, { 'X-Device-Token': agentState.deviceToken }); } catch { }
  }, 30000);

  // Activity loop
  agentState.activityTimer = setInterval(async () => {
    if (agentState.cycleBusy || !agentState.running) return; // never overlap cycles
    agentState.cycleBusy = true;
    try {
    agentState.cycle++;
    const now = Date.now();
    const nowIdle = isIdle(5);
    // Real elapsed time goes to the state we were in; then switch state.
    accountTime(now);
    agentState.wasIdle = nowIdle;

    // No fabricated data: if the foreground app can't be read, report 'Unknown'.
    const appName = nowIdle ? null : ((await getForegroundApp()) || 'Unknown');
    if (!agentState.running) return; // stopped while we awaited
    const event = {
      employeeId: agentState.employeeId, deviceId: agentState.deviceId,
      sessionId: agentState.sessionId, eventType: nowIdle ? 'idle' : 'app_change',
      appName, occurredAt: new Date().toISOString(),
    };
    const sent = await sendEvents([event]);
    if (sent) await flushOfflineQueue(); else queuePush(event);

  // Screenshot cron loop (every N mins when active, or configured interval)
    const ssIntervalMins = agentState.screenshotIntervalMinutes || 30;
    const ssMs = ssIntervalMins * 60 * 1000;
    const isEnabled = agentState.screenshotEnabled !== false;

    if (isEnabled && agentState.sessionId && (now - agentState.lastScreenshot) >= ssMs) {
      triggerAllScreenshots(nowIdle);
    }

    // Poll for remote_capture command from owner dashboard
    if (agentState.pendingRemoteCapture) {
      agentState.pendingRemoteCapture = false;
      triggerAllScreenshots(nowIdle);
    }

    // Broadcast to renderer
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('agent:update', {
        running: agentState.running,
        employeeName: agentState.employeeName,
        sessionId: agentState.sessionId,
        activeSeconds: agentState.activeSeconds,
        idleSeconds: agentState.idleSeconds,
        isIdle: nowIdle,
        currentApp: appName,
      });
    }
    } catch (err) {
      console.error('[Activity cycle error]', err);
    } finally {
      agentState.cycleBusy = false;
    }
  }, 15000);

  // Notify server agent is now online (instant presence signal)
  post(`${base}/agent/online`, { deviceId: agentState.deviceId, employeeId: agentState.employeeId }, { 'X-Device-Token': agentState.deviceToken }).catch(() => {});

  return { ok: true, employeeName: agentState.employeeName, sessionId: agentState.sessionId };
}

async function stopAgent() {
  if (!agentState.running) return { ok: true };
  clearInterval(agentState.heartbeatTimer);
  clearInterval(agentState.activityTimer);
  if (commandPollTimer) clearInterval(commandPollTimer);

  accountTime(); // final slice since the last cycle

  const remaining = queueFlush();
  if (remaining.length) {
    const ok = await sendEvents(remaining);
    if (!ok) queueRestore(remaining);
  }

  try {
    await post(`${agentState.apiBase}/agent/session/end`, {
      sessionId: agentState.sessionId, employeeId: agentState.employeeId,
      deviceId: agentState.deviceId, activeSeconds: agentState.activeSeconds, idleSeconds: agentState.idleSeconds,
    }, { 'X-Device-Token': agentState.deviceToken });
  } catch { }

  agentState.running = false;
  agentState.sessionId = '';
  return { ok: true };
}

// ─── ELECTRON WINDOW + TRAY ───────────────────────────────────────────────────
let mainWindow = null;
let tray = null;
let localServerUrl = null;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
};

function getWebDistDir() {
  const candidates = [
    path.join(process.resourcesPath, 'web-dist'),
    path.join(__dirname, '..', 'web', 'dist'),
    path.join(__dirname, 'web-dist'),
    path.join(app.getAppPath(), '..', 'web-dist'),
  ];
  for (const c of candidates) {
    if (fs.existsSync(path.join(c, 'index.html'))) return c;
  }
  return candidates[0];
}

function startStaticServer() {
  if (localServerUrl) return Promise.resolve(localServerUrl);

  const staticDir = getWebDistDir();

  return new Promise((resolve) => {
    const srv = http.createServer((req, res) => {
      try {
        const parsed = new URL(req.url, 'http://127.0.0.1');
        let relPath = decodeURIComponent(parsed.pathname);
        if (relPath === '/') relPath = '/index.html';

        let filePath = path.resolve(staticDir, '.' + path.sep + relPath);

        // Block path traversal (e.g. /..%2f..%2fsecret) - must stay inside staticDir
        const root = path.resolve(staticDir) + path.sep;
        if (!filePath.startsWith(root)) {
          res.writeHead(403, { 'Content-Type': 'text/plain' });
          return res.end('Forbidden');
        }

        // Fallback for SPA routing
        if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
          filePath = path.join(staticDir, 'index.html');
        }

        const ext = path.extname(filePath).toLowerCase();
        const contentType = MIME_TYPES[ext] || 'application/octet-stream';

        fs.readFile(filePath, (err, data) => {
          if (err) {
            res.writeHead(404, { 'Content-Type': 'text/plain' });
            res.end('File Not Found');
          } else {
            res.writeHead(200, {
              'Content-Type': contentType,
              'Cache-Control': 'no-cache',
            });
            res.end(data);
          }
        });
      } catch (err) {
        res.writeHead(500, { 'Content-Type': 'text/plain' });
        res.end('Internal Server Error');
      }
    });

    srv.listen(0, '127.0.0.1', () => {
      const port = srv.address().port;
      localServerUrl = `http://127.0.0.1:${port}`;
      console.log(`[UPF Static Server] Serving UI from ${staticDir} at ${localServerUrl}`);
      resolve(localServerUrl);
    });
  });
}

// Simple 16x16 tray icon (blue square)
function createTrayIcon() {
  const size = 16;
  const buf = Buffer.alloc(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    buf[i * 4] = 30;   // R
    buf[i * 4 + 1] = 120; // G
    buf[i * 4 + 2] = 255; // B
    buf[i * 4 + 3] = 255; // A
  }
  return nativeImage.createFromBuffer(buf, { width: size, height: size });
}

function getIconPath() {
  const candidates = [
    path.join(process.resourcesPath, 'web-dist', 'upf-icon.png'),
    path.join(__dirname, 'upf-icon.png'),
    path.join(__dirname, '..', 'web', 'public', 'upf-icon.png'),
  ];
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  return candidates[0];
}

function checkDevServer() {
  return new Promise((resolve) => {
    const req = http.get('http://127.0.0.1:5173', (res) => {
      resolve(res.statusCode < 400);
    });
    req.on('error', () => resolve(false));
    req.setTimeout(500, () => { req.destroy(); resolve(false); });
  });
}

async function createWindow() {
  Menu.setApplicationMenu(null); // Remove default top menu bar (File Edit View Window)

  const iconPath = getIconPath();
  const iconImg = fs.existsSync(iconPath) ? nativeImage.createFromPath(iconPath) : createTrayIcon();

  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    title: 'UPF WorkHub',
    icon: iconImg,
    autoHideMenuBar: true,
    backgroundColor: '#f8fafc',
    show: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      allowRunningInsecureContent: false,
      devTools: isDev,
    },
  });

  const isDevRunning = await checkDevServer();
  const url = isDevRunning ? 'http://127.0.0.1:5173' : await startStaticServer();
  console.log('[Electron] Loading URL:', url);

  mainWindow.webContents.on('console-message', (event) => {
    const logLine = `[Renderer Console][${event.level}] ${event.message} (${event.sourceId}:${event.lineNumber})\n`;
    try { fs.appendFileSync(path.join(app.getPath('userData'), 'electron_render.log'), logLine); } catch {}
  });

  mainWindow.webContents.on('did-fail-load', (_event, errorCode, errorDescription, validatedURL) => {
    const logLine = `[Renderer Fail] ${errorCode}: ${errorDescription} (${validatedURL})\n`;
    try { fs.appendFileSync(path.join(app.getPath('userData'), 'electron_render.log'), logLine); } catch {}
  });

  mainWindow.loadURL(url);

  mainWindow.webContents.once('dom-ready', () => {
    mainWindow.show();
    mainWindow.focus();
  });

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
    mainWindow.focus();
  });

  // Minimize to tray on close
  mainWindow.on('close', (e) => {
    e.preventDefault();
    mainWindow.hide();
    if (tray) tray.displayBalloon({ title: 'UPF WorkHub', content: 'Agent is still running in the background.' });
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) shell.openExternal(url); // only web links, never file:/custom schemes
    return { action: 'deny' };
  });
  // Keep the window on the local UI; open anything else in the default browser.
  mainWindow.webContents.on('will-navigate', (e, navUrl) => {
    if (!navUrl.startsWith('http://127.0.0.1:')) {
      e.preventDefault();
      if (/^https?:\/\//i.test(navUrl)) shell.openExternal(navUrl);
    }
  });
}

function createTray() {
  const iconPath = getIconPath();
  const iconImg = fs.existsSync(iconPath) ? nativeImage.createFromPath(iconPath) : createTrayIcon();
  tray = new Tray(iconImg);
  tray.setToolTip('UPF WorkHub');

  const menu = Menu.buildFromTemplate([
    { label: 'Show UPF WorkHub', click: () => { mainWindow.show(); mainWindow.focus(); } },
    { label: 'Hide', click: () => mainWindow.hide() },
    { type: 'separator' },
    {
      label: 'End Workday & Quit', click: async () => {
        await stopAgent();
        mainWindow.destroy();
        app.quit();
      }
    },
  ]);
  tray.setContextMenu(menu);
  tray.on('double-click', () => { mainWindow.show(); mainWindow.focus(); });
}

// ─── IPC HANDLERS ─────────────────────────────────────────────────────────────
ipcMain.handle('agent:start', async (_e, { pin, apiUrl }) => startAgent({ pin, apiUrl }));
ipcMain.handle('agent:stop', async () => stopAgent());
ipcMain.handle('agent:status', () => ({
  running: agentState.running,
  employeeName: agentState.employeeName,
  sessionId: agentState.sessionId,
  activeSeconds: agentState.activeSeconds,
  idleSeconds: agentState.idleSeconds,
}));
ipcMain.handle('agent:tasks', async () => {
  if (!agentState.running || !agentState.employeeId) return { tasks: [] };
  try {
    const r = await get(`${agentState.apiBase}/agent/tasks?employeeId=${agentState.employeeId}`, { 'X-Device-Token': agentState.deviceToken });
    return { tasks: r.tasks || [] };
  } catch { return { tasks: [] }; }
});

// ─── APP LIFECYCLE ────────────────────────────────────────────────────────────
app.setAppUserModelId('com.corvusstudio.upfworkhub'); // Windows taskbar grouping and icon
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) { mainWindow.show(); mainWindow.focus(); }
  });

  app.whenReady().then(() => {
    createWindow();
    createTray();
  });

  app.on('window-all-closed', (e) => {
    e.preventDefault(); // keep in tray
  });

  app.on('before-quit', async (e) => {
    e.preventDefault();
    // Notify server agent is going offline BEFORE stopping
    if (agentState.running && agentState.deviceToken) {
      try {
        await Promise.race([
          post(`${agentState.apiBase}/agent/offline`, {
            deviceId: agentState.deviceId,
            employeeId: agentState.employeeId,
          }, { 'X-Device-Token': agentState.deviceToken }),
          new Promise((r) => setTimeout(r, 3000)),
        ]);
      } catch { }
    }
    await stopAgent();
    app.exit(0);
  });
}
