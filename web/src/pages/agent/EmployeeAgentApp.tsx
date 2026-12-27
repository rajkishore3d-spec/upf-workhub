import { useState, useEffect, useRef, useCallback } from 'react';
import { api } from '../../lib/api';
import { reportServerIssue, reportServerOk } from '../../lib/serverStatus';
import ProofImagePicker from '../../components/ProofImagePicker';
import { uploadProofImage, proofErrorMessage } from '../../lib/proof';
import {
  ShieldCheck, Lock, UserCheck, KeyRound, Bell, CheckSquare,
  Clock, Activity, TrendingUp, Play, Pause, Upload, AlertCircle, Wifi, WifiOff, X
} from 'lucide-react';

interface Task {
  id: string;
  title: string;
  status: string;
  priority: string;
  deadline: string | null;
  targetCount: number | null;
  targetUnit: string | null;
  category: { name: string } | null;
  subCategory?: string | null;
}

interface SessionState {
  sessionId: string | null;
  employeeId: string | null;
  userId: string | null;
  deviceId: string | null;
  deviceToken: string | null;
  activeSeconds: number;
  idleSeconds: number;
  lastActivity: string | null;
}

const API_BASE = (import.meta as any).env?.VITE_API_URL?.replace('/api', '') || 'http://localhost:3001';
const API = API_BASE + '/api';

// Same server-status handling as the main API client: 15s timeout and a shared offline screen
async function agentFetch(url: string, init: RequestInit) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 15000);
  try {
    const res = await fetch(url, { ...init, signal: ctrl.signal });
    if (res.status === 502 || res.status === 503 || res.status === 504) reportServerIssue('unavailable'); else reportServerOk();
    return res.json();
  } catch (err: any) {
    reportServerIssue(err?.name === 'AbortError' ? 'timeout' : 'unreachable');
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

function agentPost(path: string, body: Record<string, unknown>, deviceToken: string) {
  return agentFetch(`${API}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Device-Token': deviceToken },
    body: JSON.stringify(body),
  });
}

function agentGet(path: string, deviceToken: string) {
  return agentFetch(`${API}${path}`, { headers: { 'X-Device-Token': deviceToken } });
}

export default function EmployeeAgentApp() {
  // Auth / login state
  const [phase, setPhase] = useState<'login' | 'active' | 'locked'>('login');
  const [pin, setPin] = useState('');
  const [loginError, setLoginError] = useState('');
  const [loginLoading, setLoginLoading] = useState(false);

  // Session
  const [session, setSession] = useState<SessionState>({
    sessionId: null, employeeId: null, userId: null,
    deviceId: null, deviceToken: null,
    activeSeconds: 0, idleSeconds: 0, lastActivity: null,
  });
  const sessionRef = useRef(session);
  sessionRef.current = session;

  // Tasks + daily
  const [tasks, setTasks] = useState<Task[]>([]);
  const [daily, setDaily] = useState<any>(null);
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [lastSync, setLastSync] = useState<Date | null>(null);
  const [unreadCount, setUnreadCount] = useState(0);

  // Proof Submission Modal State
  const [submitModalTask, setSubmitModalTask] = useState<Task | null>(null);
  const [proofCount, setProofCount] = useState('');
  const [proofLink, setProofLink] = useState('');
  const [proofNotes, setProofNotes] = useState('');
  const [proofSubmitting, setProofSubmitting] = useState(false);
  const [proofImage, setProofImage] = useState<File | null>(null);
  const [proofError, setProofError] = useState('');
  useEffect(() => { setProofImage(null); setProofError(''); }, [submitModalTask]);

  const handleSubmitProof = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!submitModalTask) return;
    setProofSubmitting(true);
    setProofError('');
    try {
      const proofScreenshotUrl = proofImage ? await uploadProofImage(submitModalTask.id, proofImage) : undefined;
      await api.post(`/tasks/${submitModalTask.id}/submit`, {
        completedCount: proofCount ? Number(proofCount) : undefined,
        notes: proofNotes || undefined,
        linkUrl: proofLink || undefined,
        proofScreenshotUrl,
      });
      setSubmitModalTask(null);
      setProofCount('');
      setProofLink('');
      setProofNotes('');
      setProofImage(null);
      if (session.deviceToken && session.employeeId) {
        fetchTasks(session.deviceToken, session.employeeId);
      }
    } catch (err) {
      console.error(err);
      setProofError(proofErrorMessage(err));
    } finally {
      setProofSubmitting(false);
    }
  };

  // Timers
  const heartbeatRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const activityRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Online/offline detection
  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => { window.removeEventListener('online', handleOnline); window.removeEventListener('offline', handleOffline); };
  }, []);

  const fetchTasks = useCallback(async (deviceToken: string, employeeId: string) => {
    try {
      const r = await agentGet(`/agent/tasks?employeeId=${employeeId}`, deviceToken);
      setTasks(r.tasks || []);
    } catch { /* offline - keep existing */ }
  }, []);

  const fetchDaily = useCallback(async () => {
    try {
      const r = await api.get('/reports/employee-daily');
      setDaily(r.data);
    } catch { /* ignore */ }
  }, []);

  const fetchNotifCount = useCallback(async () => {
    try {
      const r = await api.get('/reports/notifications');
      setUnreadCount(r.data.unreadCount || 0);
    } catch { /* ignore */ }
  }, []);

  // ── HANDLE PIN LOGIN ────────────────────────────────────────────────────────

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pin.trim()) return;
    setLoginLoading(true);
    setLoginError('');

    try {
      // 1. Auth
      const authRes = await fetch(`${API}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin }),
      });
      const authData = await authRes.json();
      if (!authRes.ok || !authData.token) throw new Error(authData.error || 'Login failed');
      const { token: userToken, user } = authData;
      if (!user?.employeeId) throw new Error('This account has no employee profile.');

      // Store token so api client works for employee-side calls
      localStorage.setItem('hrc_token', userToken);
      localStorage.setItem('hrc_user', JSON.stringify(user));

      const { id: userId, employeeId } = user;

      // 2. Register device
      const hostname = 'WEB-AGENT-' + Math.random().toString(36).slice(2, 7).toUpperCase();
      const regRes = await fetch(`${API}/agent/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId, deviceName: hostname,
          deviceFingerprint: `WEBAGENT-${userId}`,
          agentVersion: '1.1.0-web',
        }),
      });
      const regData = await regRes.json();
      if (!regRes.ok) throw new Error(regData.error || 'Device registration failed');
      const { deviceId, deviceToken } = regData;

      // 3. Start session
      const sessData = await agentPost('/agent/session/start', { employeeId, deviceId }, deviceToken);
      const sessionId = sessData.sessionId;

      const newSession: SessionState = {
        sessionId, employeeId, userId,
        deviceId, deviceToken,
        activeSeconds: 0, idleSeconds: 0, lastActivity: null,
      };
      setSession(newSession);
      setPhase('active');
      setPin('');
      localStorage.setItem('hrc_workday_start', new Date().toISOString());

      // Fetch initial data
      await Promise.all([fetchTasks(deviceToken, employeeId), fetchDaily(), fetchNotifCount()]);

      startTimers(deviceToken, employeeId, deviceId, sessionId);

    } catch (err: any) {
      setLoginError(err.message || 'Login failed. Please check your PIN.');
    } finally {
      setLoginLoading(false);
    }
  };

  // ── TIMERS ──────────────────────────────────────────────────────────────────

  const startTimers = (deviceToken: string, employeeId: string, deviceId: string, sessionId: string) => {
    // Live active time counter
    timerRef.current = setInterval(() => {
      setSession(prev => ({ ...prev, activeSeconds: prev.activeSeconds + 1 }));
    }, 1000);

    // Heartbeat every 30s
    heartbeatRef.current = setInterval(async () => {
      try {
        await agentPost('/agent/heartbeat', { deviceId }, deviceToken);
        setLastSync(new Date());
      } catch { /* offline buffer - will retry */ }
    }, 30000);

    // Activity event every 15s
    const apps = [
      'Chrome - Amazon Seller', 'Microsoft Excel', 'Zendesk Support',
      'Salesforce CRM', 'Slack Workspace', 'VS Code',
    ];
    let appIdx = 0;
    activityRef.current = setInterval(async () => {
      appIdx = (appIdx + 1) % apps.length;
      try {
        await agentPost('/agent/events', {
          events: [{
            employeeId, deviceId, sessionId,
            eventType: 'app_change',
            appName: apps[appIdx],
            occurredAt: new Date().toISOString(),
          }],
        }, deviceToken);
        setSession(prev => ({ ...prev, lastActivity: apps[appIdx] }));
      } catch { /* offline */ }

      // Refresh tasks and notifications
      fetchTasks(deviceToken, employeeId);
      fetchNotifCount();
    }, 15000);

    // Daily report refresh every 5 min
    setInterval(fetchDaily, 5 * 60 * 1000);
  };

  // ── END SESSION ─────────────────────────────────────────────────────────────

  const endSession = useCallback(async () => {
    const s = sessionRef.current;
    if (!s.sessionId || !s.deviceToken) return;

    clearInterval(heartbeatRef.current!);
    clearInterval(activityRef.current!);
    clearInterval(timerRef.current!);

    try {
      await agentPost('/agent/session/end', {
        sessionId: s.sessionId,
        employeeId: s.employeeId,
        deviceId: s.deviceId,
        activeSeconds: s.activeSeconds,
        idleSeconds: s.idleSeconds,
      }, s.deviceToken);
    } catch { /* best-effort */ }

    localStorage.removeItem('hrc_workday_start');
    setPhase('login');
    setSession({
      sessionId: null, employeeId: null, userId: null,
      deviceId: null, deviceToken: null,
      activeSeconds: 0, idleSeconds: 0, lastActivity: null,
    });
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      clearInterval(heartbeatRef.current!);
      clearInterval(activityRef.current!);
      clearInterval(timerRef.current!);
    };
  }, []);

  // ── HELPERS ─────────────────────────────────────────────────────────────────

  const formatHMS = (s: number) => {
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = s % 60;
    return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${sec.toString().padStart(2, '0')}`;
  };

  const priorityColor = (p: string) =>
    p === 'high' ? '#dc2626' : p === 'low' ? '#64748b' : '#d97706';

  const statusBg = (s: string) =>
    s === 'in_progress' ? '#dbeafe' : s === 'submitted' ? '#dcfce7' : s === 'approved' ? '#dcfce7' : '#f1f5f9';
  const statusText = (s: string) =>
    s === 'in_progress' ? '#2563eb' : s === 'submitted' ? '#16a34a' : s === 'approved' ? '#16a34a' : '#64748b';
  const statusLabel = (s: string) =>
    s === 'in_progress' ? 'In Progress' : s === 'submitted' ? 'Submitted' : s === 'approved' ? 'Done' : 'Pending';

  const userName = (() => {
    try { return JSON.parse(localStorage.getItem('hrc_user') || '{}').name || 'Employee'; } catch { return 'Employee'; }
  })();

  const initials = userName.split(' ').map((n: string) => n[0]).join('').toUpperCase().slice(0, 2);

  // ── RENDER ──────────────────────────────────────────────────────────────────

  return (
    <div style={{
      minHeight: '100vh', padding: '1.5rem', display: 'flex', alignItems: 'center', justifyContent: 'center',
      background: 'linear-gradient(135deg, #dcfce7 0%, #e0f2fe 45%, #f3e8ff 100%)',
      fontFamily: 'Plus Jakarta Sans, sans-serif'
    }}>
      <div style={{
        width: '100%', maxWidth: '1440px', minHeight: '880px',
        background: 'rgba(255, 255, 255, 0.75)',
        backdropFilter: 'blur(24px)', WebkitBackdropFilter: 'blur(24px)',
        border: '1px solid rgba(255, 255, 255, 0.95)',
        borderRadius: '28px',
        boxShadow: '0 30px 60px -12px rgba(13, 148, 136, 0.12)',
        display: 'flex', overflow: 'hidden'
      }}>

        {/* ── LEFT SIDEBAR ── */}
        <aside style={{
          width: '230px', background: 'rgba(255, 255, 255, 0.6)',
          borderRight: '1px solid rgba(255, 255, 255, 0.8)',
          display: 'flex', flexDirection: 'column', padding: '2rem 1.25rem',
          flexShrink: 0
        }}>
          <div style={{ marginBottom: '2rem' }}>
            <img src="./upf-logo.png" alt="UPF Logo" style={{ height: '55px', maxWidth: '180px', objectFit: 'contain', display: 'block' }} />
          </div>

          <nav style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            <div style={{
              display: 'flex', alignItems: 'center', gap: '0.875rem',
              padding: '0.75rem 1rem', borderRadius: '14px', color: 'white',
              background: 'linear-gradient(135deg, #0d9488 0%, #047857 100%)',
              fontWeight: 700, fontSize: '0.925rem', boxShadow: '0 8px 20px rgba(13, 148, 136, 0.3)'
            }}>
              <ShieldCheck size={19} />
              <span>Dashboard</span>
            </div>
          </nav>

          {/* Session status */}
          {phase === 'active' && (
            <div style={{ marginTop: '1rem', background: '#f0fdf4', borderRadius: '14px', padding: '1rem', border: '1px solid #bbf7d0' }}>
              <div style={{ fontSize: '0.75rem', fontWeight: 800, color: '#166534', marginBottom: '0.5rem' }}>Active Session</div>
              <div style={{ fontSize: '1.25rem', fontWeight: 800, color: '#0d9488', fontFamily: 'monospace' }}>
                {formatHMS(session.activeSeconds)}
              </div>
              <div style={{ fontSize: '0.7rem', color: '#64748b', marginTop: '4px' }}>
                {isOnline ? (
                  <span style={{ color: '#16a34a', display: 'flex', alignItems: 'center', gap: '4px' }}><Wifi size={11} /> Online</span>
                ) : (
                  <span style={{ color: '#dc2626', display: 'flex', alignItems: 'center', gap: '4px' }}><WifiOff size={11} /> Offline</span>
                )}
              </div>
              {lastSync && (
                <div style={{ fontSize: '0.68rem', color: '#94a3b8', marginTop: '2px' }}>
                  Synced: {lastSync.toLocaleTimeString()}
                </div>
              )}
            </div>
          )}

          {phase === 'active' && (
            <button
              onClick={() => setPhase('locked')}
              style={{
                display: 'flex', alignItems: 'center', gap: '0.75rem',
                padding: '0.75rem 1rem', borderRadius: '14px', border: 'none',
                background: 'rgba(239, 68, 68, 0.08)', color: '#dc2626',
                fontWeight: 700, cursor: 'pointer', marginTop: '1rem'
              }}
            >
              <Lock size={18} />
              <span>Lock Screen</span>
            </button>
          )}
        </aside>

        {/* ── MAIN VIEWPORT ── */}
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0, background: 'rgba(248, 250, 252, 0.4)' }}>

          {/* Header */}
          <header style={{ padding: '2rem 2.5rem 1rem 2.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <div style={{ fontSize: '0.875rem', color: '#0d9488', fontWeight: 700, marginBottom: '0.25rem' }}>
                {phase === 'active' ? `Welcome back, ${userName}` : 'HRC WorkHub'}
              </div>
              <h1 style={{ fontSize: '2rem', fontWeight: 800, color: '#064e3b', letterSpacing: '-0.02em', margin: 0 }}>
                {phase === 'active' ? 'My Workstation' : phase === 'locked' ? 'Locked' : 'Sign In'}
              </h1>
            </div>

            {phase === 'active' && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                {/* Notification indicator */}
                <div style={{ position: 'relative' }}>
                  <button style={{
                    width: '42px', height: '42px', borderRadius: '50%', background: '#ffffff',
                    border: '1px solid rgba(255,255,255,0.9)', display: 'flex', alignItems: 'center', justifyContent: 'center',
                    color: '#0d9488', cursor: 'pointer', boxShadow: '0 4px 12px rgba(0,0,0,0.03)'
                  }}>
                    <Bell size={18} />
                    {unreadCount > 0 && (
                      <span style={{
                        position: 'absolute', top: '8px', right: '8px', width: '10px', height: '10px',
                        borderRadius: '50%', background: '#dc2626', border: '2px solid white'
                      }} />
                    )}
                  </button>
                </div>

                {/* Avatar */}
                <div style={{
                  width: '42px', height: '42px', borderRadius: '50%',
                  background: 'linear-gradient(135deg, #0d9488 0%, #047857 100%)',
                  color: 'white', fontWeight: 800, fontSize: '0.9rem',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  boxShadow: '0 4px 12px rgba(13,148,136,0.3)'
                }}>
                  {initials}
                </div>

                {/* End session */}
                <button
                  onClick={endSession}
                  style={{
                    padding: '0.5rem 1rem', borderRadius: '10px', border: '1.5px solid #dc2626',
                    background: 'rgba(220,38,38,0.05)', color: '#dc2626', fontWeight: 700,
                    fontSize: '0.8rem', cursor: 'pointer'
                  }}
                >
                  End Session
                </button>
              </div>
            )}
          </header>

          {/* ── LOCK SCREEN ── */}
          {phase === 'locked' ? (
            <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '2rem' }}>
              <div className="saasbold-card" style={{ padding: '2.5rem', width: '100%', maxWidth: '380px', textAlign: 'center' }}>
                <div style={{ background: 'rgba(13, 148, 136, 0.1)', display: 'inline-flex', padding: '0.875rem', borderRadius: '1rem', marginBottom: '1rem' }}>
                  <KeyRound size={32} color="#0d9488" />
                </div>
                <h2 style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: '0.25rem', color: '#064e3b' }}>Workstation Locked</h2>
                <p style={{ fontSize: '0.8125rem', color: '#64748b', marginBottom: '1.5rem' }}>Enter your PIN to resume session</p>
                <form onSubmit={e => { e.preventDefault(); setPhase('active'); setPin(''); }}>
                  <input
                    type="password" maxLength={4} value={pin}
                    onChange={e => setPin(e.target.value)}
                    placeholder="Enter PIN"
                    style={{ width: '100%', padding: '0.875rem', borderRadius: '0.75rem', background: '#f8fafc', border: '1.5px solid #0d9488', color: '#0f172a', textAlign: 'center', fontSize: '1.5rem', fontFamily: 'monospace', letterSpacing: '0.25em', marginBottom: '1rem', outline: 'none', boxSizing: 'border-box' }}
                  />
                  <button type="submit" className="btn btn-teal" style={{ width: '100%', justifyContent: 'center' }}>
                    <UserCheck size={16} /> Unlock
                  </button>
                </form>
              </div>
            </div>

          ) : phase === 'login' ? (
            /* ── LOGIN SCREEN ── */
            <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '2rem' }}>
              <div className="saasbold-card" style={{ padding: '2.5rem', width: '100%', maxWidth: '400px' }}>
                <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
                  <div style={{ background: 'rgba(13,148,136,0.1)', display: 'inline-flex', padding: '1rem', borderRadius: '1rem', marginBottom: '1rem' }}>
                    <ShieldCheck size={36} color="#0d9488" />
                  </div>
                  <h2 style={{ fontSize: '1.5rem', fontWeight: 800, color: '#064e3b', margin: '0 0 4px' }}>Employee Sign In</h2>
                  <p style={{ color: '#64748b', fontSize: '0.875rem' }}>Enter your PIN to start your workday</p>
                </div>

                <form onSubmit={handleLogin}>
                  <label style={{ fontSize: '0.8rem', fontWeight: 700, color: '#475569', display: 'block', marginBottom: '6px' }}>
                    4-Digit PIN
                  </label>
                  <input
                    type="password" maxLength={4} value={pin}
                    onChange={e => setPin(e.target.value)}
                    placeholder="4-8 digit PIN"
                    required
                    style={{
                      width: '100%', padding: '0.875rem', borderRadius: '12px', background: '#f8fafc',
                      border: '1.5px solid #e2e8f0', color: '#0f172a', textAlign: 'center',
                      fontSize: '1.5rem', fontFamily: 'monospace', letterSpacing: '0.25em',
                      outline: 'none', marginBottom: '1rem', boxSizing: 'border-box'
                    }}
                  />
                  {loginError && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#dc2626', fontSize: '0.8125rem', marginBottom: '1rem' }}>
                      <AlertCircle size={15} /> {loginError}
                    </div>
                  )}
                  <button
                    type="submit" disabled={loginLoading || pin.length < 4}
                    style={{
                      width: '100%', padding: '0.875rem', borderRadius: '12px',
                      background: 'linear-gradient(135deg, #0d9488 0%, #047857 100%)',
                      color: 'white', border: 'none', fontWeight: 800, fontSize: '1rem',
                      cursor: loginLoading || pin.length < 4 ? 'not-allowed' : 'pointer',
                      opacity: loginLoading || pin.length < 4 ? 0.7 : 1,
                      display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem'
                    }}
                  >
                    <UserCheck size={18} />
                    {loginLoading ? 'Signing in...' : 'Start Workday'}
                  </button>
                </form>

                <div style={{ marginTop: '1.5rem', padding: '0.75rem', background: '#f0fdf4', borderRadius: '10px', fontSize: '0.75rem', color: '#166534', textAlign: 'center' }}>
                  Secure employee authentication. Session will be tracked.
                </div>
              </div>
            </div>

          ) : (
            /* ── ACTIVE DASHBOARD ── */
            <main style={{ flex: 1, padding: '1rem 2.5rem 2.5rem 2.5rem', overflowY: 'auto' }}>

              {/* Needs Attention / Proof Submission Alert Banner */}
              {tasks.some(t => ['in_progress', 'paused', 'revision_required'].includes(t.status)) && (
                <div style={{
                  background: 'linear-gradient(135deg, #fffbeb 0%, #fef3c7 100%)',
                  border: '1.5px solid #fde68a', borderRadius: '16px', padding: '1rem 1.25rem',
                  marginBottom: '1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                  boxShadow: '0 4px 14px rgba(245, 158, 11, 0.12)'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                    <div style={{ width: '36px', height: '36px', borderRadius: '10px', background: '#f59e0b', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                      <AlertCircle size={20} />
                    </div>
                    <div>
                      <div style={{ fontSize: '0.875rem', fontWeight: 800, color: '#92400e' }}>
                        Action Required: Submit Your Work
                      </div>
                      <div style={{ fontSize: '0.75rem', color: '#b45309', marginTop: '2px' }}>
                        You have operational tasks in progress. Remember to submit your completed work count &amp; link to receive daily performance credit.
                      </div>
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      const activeTask = tasks.find(t => ['in_progress', 'paused', 'revision_required'].includes(t.status)) || tasks[0];
                      if (activeTask) {
                        setSubmitModalTask(activeTask);
                        setProofCount(String(activeTask.targetCount || ''));
                      }
                    }}
                    style={{
                      padding: '0.55rem 1rem', borderRadius: '10px', background: '#d97706',
                      border: 'none', color: 'white', fontWeight: 800, fontSize: '0.8rem',
                      cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.35rem',
                      boxShadow: '0 2px 8px rgba(217, 119, 6, 0.3)', flexShrink: 0
                    }}
                  >
                    <Upload size={14} /> Submit Work Now
                  </button>
                </div>
              )}

              {/* Metric Cards */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '1.25rem', marginBottom: '1.75rem' }}>
                <div className="saasbold-card" style={{ padding: '1.25rem', display: 'flex', alignItems: 'center', gap: '1rem' }}>
                  <div style={{ width: '42px', height: '42px', borderRadius: '12px', background: '#dcfce7', color: '#16a34a', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                    <Clock size={22} />
                  </div>
                  <div>
                    <div style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 600 }}>Active Time</div>
                    <div style={{ fontSize: '1.25rem', fontWeight: 800, color: '#064e3b', fontFamily: 'monospace' }}>{formatHMS(session.activeSeconds)}</div>
                  </div>
                </div>

                <div className="saasbold-card" style={{ padding: '1.25rem', display: 'flex', alignItems: 'center', gap: '1rem' }}>
                  <div style={{ width: '42px', height: '42px', borderRadius: '12px', background: '#dbeafe', color: '#2563eb', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                    <CheckSquare size={22} />
                  </div>
                  <div>
                    <div style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 600 }}>Tasks Today</div>
                    <div style={{ fontSize: '1.25rem', fontWeight: 800, color: '#064e3b' }}>{tasks.length}</div>
                  </div>
                </div>

                <div className="saasbold-card" style={{ padding: '1.25rem', display: 'flex', alignItems: 'center', gap: '1rem' }}>
                  <div style={{ width: '42px', height: '42px', borderRadius: '12px', background: '#f3e8ff', color: '#9333ea', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                    <TrendingUp size={22} />
                  </div>
                  <div>
                    <div style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 600 }}>Daily Score</div>
                    <div style={{ fontSize: '1.25rem', fontWeight: 800, color: '#064e3b' }}>
                      {daily?.dailyScore != null ? `${daily.dailyScore}%` : 'N/A'}
                    </div>
                  </div>
                </div>

                <div className="saasbold-card" style={{ padding: '1.25rem', display: 'flex', alignItems: 'center', gap: '1rem' }}>
                  <div style={{ width: '42px', height: '42px', borderRadius: '12px', background: '#fef3c7', color: '#d97706', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                    <Activity size={22} />
                  </div>
                  <div>
                    <div style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 600 }}>Last Active App</div>
                    <div style={{ fontSize: '0.8rem', fontWeight: 800, color: '#064e3b', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '120px' }}>
                      {session.lastActivity || 'Monitoring...'}
                    </div>
                  </div>
                </div>
              </div>

              {/* Tasks List */}
              <div className="saasbold-card" style={{ marginBottom: '1.5rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
                  <h3 style={{ fontSize: '1rem', fontWeight: 800, color: '#064e3b', margin: 0 }}>Today's Tasks</h3>
                  <span style={{ fontSize: '0.75rem', color: '#64748b' }}>{tasks.filter(t => ['pending', 'in_progress', 'paused'].includes(t.status)).length} active</span>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                  {tasks.length === 0 ? (
                    <div style={{ textAlign: 'center', color: '#64748b', padding: '2rem', fontSize: '0.875rem' }}>
                      No tasks assigned for today.
                    </div>
                  ) : tasks.slice(0, 8).map(task => (
                    <div key={task.id} style={{
                      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                      padding: '0.875rem 1rem',
                      background: task.status === 'in_progress' ? 'rgba(219, 234, 254, 0.5)' : 'rgba(241, 245, 249, 0.5)',
                      borderRadius: '12px', border: `1px solid ${task.status === 'in_progress' ? '#bfdbfe' : 'rgba(255,255,255,0.8)'}`
                    }}>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '2px' }}>
                          <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: priorityColor(task.priority), flexShrink: 0 }} />
                          <span style={{ fontWeight: 800, color: '#064e3b', fontSize: '0.875rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {task.title}
                          </span>
                        </div>
                        <div style={{ fontSize: '0.75rem', color: '#64748b' }}>
                          {task.category?.name || 'General'}
                          {task.subCategory && ` • ${task.subCategory}`}
                          {task.targetCount && ` • Target: ${task.targetCount} ${task.targetUnit || 'units'}`}
                          {task.deadline && ` • Due: ${new Date(task.deadline).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}`}
                        </div>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexShrink: 0 }}>
                        <span style={{ background: statusBg(task.status), color: statusText(task.status), padding: '0.2rem 0.5rem', borderRadius: '6px', fontSize: '0.72rem', fontWeight: 700 }}>
                          {statusLabel(task.status)}
                        </span>
                        {task.status === 'pending' && (
                          <button
                            title="Start Task"
                            onClick={async () => {
                              try {
                                await api.patch(`/tasks/${task.id}/start`);
                                if (session.deviceToken && session.employeeId)
                                  fetchTasks(session.deviceToken, session.employeeId);
                              } catch { /* ignore */ }
                            }}
                            style={{ width: '28px', height: '28px', borderRadius: '50%', background: '#0d9488', border: 'none', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}
                          >
                            <Play size={11} fill="currentColor" />
                          </button>
                        )}
                        {task.status === 'in_progress' && (
                          <>
                            <button
                              title="Pause Task"
                              onClick={async () => {
                                try {
                                  await api.patch(`/tasks/${task.id}/pause`);
                                  if (session.deviceToken && session.employeeId)
                                    fetchTasks(session.deviceToken, session.employeeId);
                                } catch { /* ignore */ }
                              }}
                              style={{ width: '28px', height: '28px', borderRadius: '50%', background: '#f59e0b', border: 'none', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}
                            >
                              <Pause size={11} fill="currentColor" />
                            </button>
                            <button
                              title="Submit Work"
                              onClick={() => {
                                setSubmitModalTask(task);
                                setProofCount(String(task.targetCount || ''));
                              }}
                              style={{
                                padding: '0.25rem 0.6rem', borderRadius: '6px', background: '#0d9488',
                                border: 'none', color: 'white', fontSize: '0.72rem', fontWeight: 800,
                                display: 'flex', alignItems: 'center', gap: '0.25rem', cursor: 'pointer'
                              }}
                            >
                              <Upload size={11} /> Submit
                            </button>
                          </>
                        )}
                        {task.status === 'paused' && (
                          <>
                            <button
                              title="Resume Task"
                              onClick={async () => {
                                try {
                                  await api.patch(`/tasks/${task.id}/resume`);
                                  if (session.deviceToken && session.employeeId)
                                    fetchTasks(session.deviceToken, session.employeeId);
                                } catch { /* ignore */ }
                              }}
                              style={{ width: '28px', height: '28px', borderRadius: '50%', background: '#3c50e0', border: 'none', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}
                            >
                              <Play size={11} fill="currentColor" />
                            </button>
                            <button
                              title="Submit Work"
                              onClick={() => {
                                setSubmitModalTask(task);
                                setProofCount(String(task.targetCount || ''));
                              }}
                              style={{
                                padding: '0.25rem 0.6rem', borderRadius: '6px', background: '#0d9488',
                                border: 'none', color: 'white', fontSize: '0.72rem', fontWeight: 800,
                                display: 'flex', alignItems: 'center', gap: '0.25rem', cursor: 'pointer'
                              }}
                            >
                              <Upload size={11} /> Submit
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Session reminder */}
              <div style={{
                background: 'linear-gradient(135deg, #0d9488 0%, #0284c7 100%)',
                borderRadius: '1.5rem', padding: '1.5rem', color: 'white',
                boxShadow: '0 15px 30px rgba(13, 148, 136, 0.25)',
                display: 'flex', justifyContent: 'space-between', alignItems: 'center'
              }}>
                <div>
                  <div style={{ fontSize: '0.75rem', fontWeight: 800, letterSpacing: '0.08em', color: '#a7f3d0', marginBottom: '0.25rem' }}>
                    REMINDER
                  </div>
                  <div style={{ fontSize: '1rem', fontWeight: 800 }}>
                    Submit your work after completing each task for credit.
                  </div>
                </div>
                <Upload size={28} color="rgba(255,255,255,0.7)" />
              </div>

            </main>
          )}

          {/* ========================================================================= */}
          {/* SUBMIT WORK PROOF MODAL IN ELECTRON AGENT                                 */}
          {/* ========================================================================= */}
          {submitModalTask && (
            <div
              style={{
                position: 'fixed', inset: 0, zIndex: 99999,
                background: 'rgba(15, 23, 42, 0.7)', backdropFilter: 'blur(10px)',
                display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1.5rem'
              }}
              onClick={() => setSubmitModalTask(null)}
            >
              <div
                style={{
                  width: '100%', maxWidth: '480px', background: '#ffffff',
                  borderRadius: '20px', border: '1px solid #e2e8f0',
                  boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
                  padding: '2rem', position: 'relative'
                }}
                onClick={e => e.stopPropagation()}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1.25rem' }}>
                  <div>
                    <h2 style={{ fontSize: '1.2rem', fontWeight: 800, color: '#064e3b', margin: 0 }}>
                      Submit Work
                    </h2>
                    <p style={{ fontSize: '0.8125rem', color: '#64748b', margin: '2px 0 0 0' }}>
                      Task: <strong>{submitModalTask.title}</strong>
                    </p>
                  </div>
                  <button
                    onClick={() => setSubmitModalTask(null)}
                    style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '8px', width: '28px', height: '28px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#64748b', cursor: 'pointer' }}
                  >
                    <X size={16} />
                  </button>
                </div>

                <form onSubmit={handleSubmitProof} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.8125rem', fontWeight: 700, color: '#334155', marginBottom: '0.35rem' }}>
                      Completed Work Unit Count
                    </label>
                    <input
                      type="number"
                      value={proofCount}
                      onChange={e => setProofCount(e.target.value)}
                      placeholder="e.g. 200"
                      style={{
                        width: '100%', padding: '0.65rem 0.85rem',
                        background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '10px',
                        fontSize: '0.875rem', fontWeight: 600, color: '#0f172a', outline: 'none',
                        boxSizing: 'border-box'
                      }}
                    />
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '0.8125rem', fontWeight: 700, color: '#334155', marginBottom: '0.35rem' }}>
                      Link (Google Sheet / URL)
                    </label>
                    <input
                      value={proofLink}
                      onChange={e => setProofLink(e.target.value)}
                      placeholder="https://docs.google.com/spreadsheets/..."
                      style={{
                        width: '100%', padding: '0.65rem 0.85rem',
                        background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '10px',
                        fontSize: '0.875rem', fontWeight: 600, color: '#0f172a', outline: 'none',
                        boxSizing: 'border-box'
                      }}
                    />
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '0.8125rem', fontWeight: 700, color: '#334155', marginBottom: '0.35rem' }}>
                      Image (optional)
                    </label>
                    <ProofImagePicker file={proofImage} onChange={setProofImage} disabled={proofSubmitting} />
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '0.8125rem', fontWeight: 700, color: '#334155', marginBottom: '0.35rem' }}>
                      Notes &amp; Details
                    </label>
                    <textarea
                      rows={3}
                      value={proofNotes}
                      onChange={e => setProofNotes(e.target.value)}
                      placeholder="Describe work completed, remarks, or highlights..."
                      style={{
                        width: '100%', padding: '0.65rem 0.85rem',
                        background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '10px',
                        fontSize: '0.875rem', fontWeight: 500, color: '#0f172a', outline: 'none', resize: 'none',
                        boxSizing: 'border-box'
                      }}
                    />
                  </div>

                  {proofError && <div role="alert" style={{ fontSize: '0.8125rem', fontWeight: 700, color: '#dc2626' }}>{proofError}</div>}
                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '0.5rem' }}>
                    <button
                      type="button"
                      onClick={() => setSubmitModalTask(null)}
                      style={{
                        padding: '0.6rem 1.25rem', borderRadius: '10px', background: '#f8fafc',
                        border: '1px solid #e2e8f0', fontSize: '0.875rem', fontWeight: 700, color: '#475569', cursor: 'pointer'
                      }}
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={proofSubmitting}
                      style={{
                        padding: '0.6rem 1.35rem', borderRadius: '10px',
                        background: 'linear-gradient(135deg, #0d9488 0%, #047857 100%)',
                        border: 'none', fontSize: '0.875rem', fontWeight: 800, color: '#ffffff',
                        boxShadow: '0 4px 12px rgba(13, 148, 136, 0.3)', cursor: 'pointer'
                      }}
                    >
                      {proofSubmitting ? 'Submitting...' : 'Submit for Review'}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}

        </div>
      </div>
    </div>
  );
}
