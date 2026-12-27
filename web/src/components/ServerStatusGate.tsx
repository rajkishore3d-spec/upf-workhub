import { useCallback, useEffect, useRef, useState } from 'react';
import { API_ORIGIN, SERVER_EVENT, pingServer, type ServerIssue, type ServerStatusDetail } from '../lib/serverStatus';

// Full-screen "server not responding" screen.
// Shown when requests time out, the API is unreachable, or a gateway error comes back.
// Retries automatically with a growing delay and reloads the app once the server answers.

const RETRY_DELAYS = [5, 10, 15, 30]; // seconds
const REQUEST_TIMEOUT_SECONDS = 15;

const COPY: Record<ServerIssue, { title: string; body: string }> = {
  timeout: {
    title: 'The server is taking too long to respond',
    body: `A request ran past ${REQUEST_TIMEOUT_SECONDS} seconds without an answer. The server may be busy or starting up.`,
  },
  unreachable: {
    title: 'Cannot reach the server',
    body: 'The app could not open a connection. Check that the HRC WorkHub API is running and that this computer is online.',
  },
  unavailable: {
    title: 'The server is temporarily unavailable',
    body: 'The server answered with a gateway error. It is usually back within a minute.',
  },
};

function formatTime(ms: number) {
  return new Date(ms).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true });
}

export default function ServerStatusGate() {
  const [issue, setIssue] = useState<ServerIssue | null>(null);
  const [lastAttempt, setLastAttempt] = useState<number>(0);
  const [attempts, setAttempts] = useState(0);
  const [countdown, setCountdown] = useState(RETRY_DELAYS[0]);
  const [checking, setChecking] = useState(false);
  const [restored, setRestored] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const dismissedAtRef = useRef(0);
  const retryRef = useRef<HTMLButtonElement>(null);
  const attemptRef = useRef(0);

  // Listen for failures reported by the API client
  useEffect(() => {
    const onStatus = (e: Event) => {
      const d = (e as CustomEvent<ServerStatusDetail>).detail;
      if (d.down && d.kind) {
        // after Dismiss, stay quiet for 30 seconds
        if (Date.now() - dismissedAtRef.current < 30000) return;
        setIssue(prev => prev ?? d.kind!);
        setLastAttempt(d.at);
        setDismissed(false);
      } else if (!d.down) {
        // server answered a normal request again
        setIssue(null);
        setDismissed(false);
        setRestored(false);
        attemptRef.current = 0;
        setAttempts(0);
        setCountdown(RETRY_DELAYS[0]);
      }
    };
    window.addEventListener(SERVER_EVENT, onStatus);
    return () => window.removeEventListener(SERVER_EVENT, onStatus);
  }, []);

  const visible = (issue !== null && !dismissed) || restored;
  const dismiss = () => { dismissedAtRef.current = Date.now(); setDismissed(true); };

  const retry = useCallback(async () => {
    if (checking) return;
    setChecking(true);
    const ok = await pingServer();
    const now = Date.now();
    setLastAttempt(now);
    attemptRef.current += 1;
    setAttempts(attemptRef.current);
    if (ok) {
      setRestored(true);
      setTimeout(() => window.location.reload(), 900);
    } else {
      const next = RETRY_DELAYS[Math.min(attemptRef.current, RETRY_DELAYS.length - 1)];
      setCountdown(next);
    }
    setChecking(false);
  }, [checking]);

  // Countdown to the next automatic retry
  useEffect(() => {
    if (!issue || restored) return;
    const timer = setInterval(() => setCountdown(c => Math.max(0, c - 1)), 1000);
    return () => clearInterval(timer);
  }, [issue, restored]);

  // Countdown reached zero: probe the server
  useEffect(() => {
    if (issue && !restored && countdown === 0 && !checking) retry();
  }, [countdown, issue, restored, checking, retry]);

  useEffect(() => {
    if (visible) retryRef.current?.focus();
  }, [visible]);

  // Browsers throttle timers in hidden windows, so also re-probe when the window comes back or the network returns
  const retryNow = useRef(retry);
  retryNow.current = retry;
  useEffect(() => {
    if (!issue || restored) return;
    const wake = () => { if (document.visibilityState === 'visible') retryNow.current(); };
    window.addEventListener('online', wake);
    document.addEventListener('visibilitychange', wake);
    window.addEventListener('focus', wake);
    return () => {
      window.removeEventListener('online', wake);
      document.removeEventListener('visibilitychange', wake);
      window.removeEventListener('focus', wake);
    };
  }, [issue, restored]);

  useEffect(() => {
    if (!visible) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') dismiss(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [visible]);

  if (!visible || !issue) return null;
  const copy = COPY[issue];
  const total = RETRY_DELAYS[Math.min(attempts, RETRY_DELAYS.length - 1)];

  return (
    <div className="srv-overlay" role="alertdialog" aria-modal="true" aria-labelledby="srv-title" aria-describedby="srv-body">
      <div className="srv-card">
        <div className="srv-status" aria-live="polite">
          <span className={`srv-dot ${restored ? 'srv-dot-ok' : ''}`} aria-hidden="true" />
          <span>{restored ? 'Connection restored' : checking ? 'Checking connection' : 'Server status: offline'}</span>
        </div>

        <h1 id="srv-title" className="srv-title">{restored ? 'Back online' : copy.title}</h1>
        <p id="srv-body" className="srv-body">
          {restored ? 'Reloading your workspace.' : copy.body}
        </p>

        <dl className="srv-details">
          <div><dt>Endpoint</dt><dd>{API_ORIGIN}</dd></div>
          <div><dt>Last attempt</dt><dd>{lastAttempt ? formatTime(lastAttempt) : 'Just now'}</dd></div>
          <div><dt>Retries</dt><dd>{attempts}</dd></div>
          <div><dt>Next retry</dt><dd>{restored ? 'Not needed' : checking ? 'Now' : `in ${countdown}s`}</dd></div>
        </dl>

        {!restored && (
          <div className="srv-progress" aria-hidden="true">
            <div className="srv-progress-bar" style={{ transform: `scaleX(${checking ? 1 : countdown / total})` }} />
          </div>
        )}

        <div className="srv-actions">
          <button ref={retryRef} type="button" className="srv-btn srv-btn-primary" onClick={retry} disabled={checking || restored}>
            {checking ? 'Checking...' : 'Retry now'}
          </button>
          <button type="button" className="srv-btn srv-btn-ghost" onClick={dismiss} disabled={restored}>
            Dismiss
          </button>
        </div>

        <div className="srv-credit">UPF WorkHub. Built by Raj Kishore, Corvus Studio.</div>
      </div>
    </div>
  );
}
