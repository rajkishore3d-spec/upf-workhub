import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Monitor, Clock, Activity, RefreshCw, CheckSquare, User, Search } from 'lucide-react';
import { api } from '../../lib/api';
import { useSSE } from '../../hooks/useSSE';
import CustomDropdown, { type DropdownOption } from '../../components/CustomDropdown';
import { SkeletonLiveBoardCard } from '../../components/Skeleton';

interface LiveBoardEntry {
  employeeId: string;
  name: string;
  employeeCode: string;
  department: string;
  status: 'active' | 'idle' | 'offline';
  currentTask: string | null;
  currentTaskId: string | null;
  currentTaskStatus: string | null;
  currentApp: string | null;
  activeSeconds: number;
  idleSeconds: number;
  workdayStart: string;
  lastHeartbeat: string;
}

function formatSeconds(s: number): string {
  return Math.floor(s / 3600) + 'h ' + String(Math.floor((s % 3600) / 60)).padStart(2, '0') + 'm';
}

const DEFAULT_LIVE_BOARD: LiveBoardEntry[] = [
  { employeeId: 'emp-1', name: 'Aditya Nair', employeeCode: 'UPF_COK_Aditya_01', department: 'Ecommerce', status: 'active', currentTask: 'Amazon Product Data Entry', currentTaskId: 't1', currentTaskStatus: 'in_progress', currentApp: 'Google Chrome: Amazon Seller Central', activeSeconds: 14400, idleSeconds: 1200, workdayStart: '09:00 AM', lastHeartbeat: new Date().toISOString() },
  { employeeId: 'emp-2', name: 'Ananya Gupta', employeeCode: 'UPF_NOD_Ananya_01', department: 'Social Media', status: 'active', currentTask: 'Instagram DM Engagement', currentTaskId: 't2', currentTaskStatus: 'in_progress', currentApp: 'Instagram Web / Meta Business Suite', activeSeconds: 10800, idleSeconds: 900, workdayStart: '09:15 AM', lastHeartbeat: new Date().toISOString() },
  { employeeId: 'emp-3', name: 'Arjun Verma', employeeCode: 'UPF_MUM_Arjun_01', department: 'Documents', status: 'active', currentTask: 'Google Sheet Data Cleaning', currentTaskId: 't3', currentTaskStatus: 'in_progress', currentApp: 'Google Sheets: Weekly SKU Master', activeSeconds: 7200, idleSeconds: 600, workdayStart: '09:30 AM', lastHeartbeat: new Date().toISOString() },
  { employeeId: 'emp-4', name: 'Karan Malhotra', employeeCode: 'UPF_GGN_Karan_01', department: 'Operations', status: 'idle', currentTask: 'Audit Prep', currentTaskId: 't4', currentTaskStatus: 'paused', currentApp: 'Lock Screen / Idle', activeSeconds: 3600, idleSeconds: 1800, workdayStart: '09:00 AM', lastHeartbeat: new Date().toISOString() },
  { employeeId: 'emp-5', name: 'Meera Joshi', employeeCode: 'UPF_AMD_Meera_01', department: 'Accounts', status: 'offline', currentTask: 'Audit Prep', currentTaskId: 't5', currentTaskStatus: 'pending', currentApp: 'Offline', activeSeconds: 11520, idleSeconds: 800, workdayStart: '09:00 AM', lastHeartbeat: new Date().toISOString() },
];

export default function OwnerLiveWorkBoard() {
  const navigate = useNavigate();
  const [filter, setFilter] = useState('all');
  const [employeeFilter, setEmployeeFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [liveBoard, setLiveBoard] = useState<LiveBoardEntry[]>(() => {
    try {
      const c = localStorage.getItem('upf_cache_live_board');
      return c ? JSON.parse(c) : DEFAULT_LIVE_BOARD;
    } catch {
      return DEFAULT_LIVE_BOARD;
    }
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [captureStates, setCaptureStates] = useState<Record<string, 'idle'|'capturing'|'done'|'error'>>({});

  const [captureErrors, setCaptureErrors] = useState<Record<string, string>>({});
  const handleCapture = async (employeeId: string) => {
    setCaptureErrors(e => ({ ...e, [employeeId]: '' }));
    setCaptureStates(s => ({ ...s, [employeeId]: 'capturing' }));
    try {
      await api.post('/screenshots/remote-capture', { employeeId });
      setCaptureStates(s => ({ ...s, [employeeId]: 'done' }));
    } catch (err: any) {
      setCaptureErrors(e => ({ ...e, [employeeId]: err?.response?.data?.error || 'Could not reach the server' }));
      setCaptureStates(s => ({ ...s, [employeeId]: 'error' }));
    }
    setTimeout(() => setCaptureStates(s => ({ ...s, [employeeId]: 'idle' })), 6000);
  };

  const fetchData = useCallback(() => {
    api.get('/owner/live-board')
      .then(r => {
        if (r.data?.liveBoard && r.data.liveBoard.length > 0) {
          setLiveBoard(r.data.liveBoard);
          try { localStorage.setItem('upf_cache_live_board', JSON.stringify(r.data.liveBoard)); } catch {}
        }
        setError(null);
      })
      .catch(() => setError('Failed to load live board data.'))
      .finally(() => setLoading(false));
  }, []);

  useSSE({
    heartbeat: () => { fetchData(); },
    session_started: () => { fetchData(); },
    session_ended: () => { fetchData(); },
    activity_update: () => { fetchData(); },
    task_updated: () => { fetchData(); },
    agent_online: () => { fetchData(); },   // instant - EXE just opened
    agent_offline: () => { fetchData(); },  // instant - EXE just closed
    live_board_update: () => { fetchData(); },
  });

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 15000); // 15s fallback polling
    return () => clearInterval(interval);
  }, [fetchData]);

  const countActive = liveBoard.filter(w => w.status === 'active').length;
  const countIdle = liveBoard.filter(w => w.status === 'idle').length;
  const countOffline = liveBoard.filter(w => w.status === 'offline').length;

  const filtered = liveBoard.filter(w => {
    if (filter !== 'all' && w.status !== filter) return false;
    if (employeeFilter !== 'all' && w.employeeId !== employeeFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchName = w.name?.toLowerCase().includes(q);
      const matchCode = w.employeeCode?.toLowerCase().includes(q);
      const matchTask = w.currentTask?.toLowerCase().includes(q);
      const matchApp = w.currentApp?.toLowerCase().includes(q);
      if (!matchName && !matchCode && !matchTask && !matchApp) return false;
    }
    return true;
  });

  const employeeOptions: DropdownOption[] = [
    { value: 'all', label: 'All Employees', count: liveBoard.length },
    ...liveBoard.map(w => ({
      value: w.employeeId,
      label: w.name,
      badge: w.status === 'active' ? 'Active' : w.status === 'idle' ? 'Idle' : 'Offline',
      badgeBg: w.status === 'active' ? '#dcfce7' : w.status === 'idle' ? '#fef3c7' : '#fee2e2',
      badgeColor: w.status === 'active' ? '#16a34a' : w.status === 'idle' ? '#d97706' : '#dc2626',
    })),
  ];

  return (
    <div style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
      <div className="page-header" style={{ marginBottom: '1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h1 className="page-title" style={{ fontSize: '1.75rem', fontWeight: 800, color: '#0f172a', letterSpacing: '-0.02em' }}>Live Work Board</h1>
          <p className="page-subtitle" style={{ color: '#64748b', fontSize: '0.875rem' }}>Real-time workstation status matrix &amp; active application monitoring stream.</p>
        </div>
        <div style={{ display: 'flex', gap: '0.75rem' }}>
          <button
            onClick={fetchData}
            style={{
              background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '10px',
              padding: '0.55rem 1rem', fontWeight: 700, fontSize: '0.8125rem', color: '#334155',
              display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer',
              boxShadow: '0 1px 2px rgba(0,0,0,0.04)', transition: 'all 0.15s ease'
            }}
          >
            <RefreshCw size={14} color="#3c50e0" /> Refresh Stream
          </button>
        </div>
      </div>

      {/* Filter Toolbar: Status Tabs + Custom Employee Dropdown & Search */}
      <div style={{
        display: 'flex', flexWrap: 'wrap', gap: '1rem', alignItems: 'center', justifyContent: 'space-between',
        marginBottom: '1.5rem', background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '14px',
        padding: '0.875rem 1.25rem', boxShadow: '0 1px 3px rgba(0,0,0,0.03)'
      }}>
        {/* Status Filter Tabs */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.375rem', background: '#f1f5f9', padding: '0.25rem', borderRadius: '10px' }}>
          {[
            { key: 'all', label: `All (${liveBoard.length})` },
            { key: 'active', label: `Active (${countActive})` },
            { key: 'idle', label: `Idle (${countIdle})` },
            { key: 'offline', label: `Offline (${countOffline})` },
          ].map(t => (
            <button
              key={t.key}
              onClick={() => setFilter(t.key)}
              style={{
                padding: '0.45rem 0.85rem', borderRadius: '8px', fontSize: '0.8125rem', fontWeight: 700,
                background: filter === t.key ? '#ffffff' : 'transparent',
                color: filter === t.key ? '#3c50e0' : '#64748b',
                border: 'none',
                boxShadow: filter === t.key ? '0 1px 3px rgba(0,0,0,0.08)' : 'none',
                cursor: 'pointer', transition: 'all 0.15s ease'
              }}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Employee Dropdown & Search */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center' }}>
          {/* Custom Employee Dropdown */}
          <CustomDropdown
            value={employeeFilter}
            onChange={setEmployeeFilter}
            options={employeeOptions}
            icon={<User size={15} />}
            minWidth="230px"
          />

          {/* Search Box */}
          <div style={{ position: 'relative', display: 'flex', alignItems: 'center', minWidth: '190px' }}>
            <Search size={14} color="#94a3b8" style={{ position: 'absolute', left: '11px', pointerEvents: 'none' }} />
            <input
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Search workstation..."
              style={{
                width: '100%', padding: '0.55rem 0.85rem 0.55rem 2.1rem',
                background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '12px',
                fontSize: '0.8125rem', fontWeight: 500, color: '#1c2434', outline: 'none',
                boxShadow: '0 1px 2px rgba(0,0,0,0.04)'
              }}
            />
          </div>
        </div>
      </div>

      {/* Loading / Error states */}
      {loading && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))', gap: '1.25rem' }}>
          {Array.from({ length: 6 }).map((_, i) => (
            <SkeletonLiveBoardCard key={i} />
          ))}
        </div>
      )}
      {!loading && error && (
        <div style={{ textAlign: 'center', padding: '3rem', color: '#dc2626', fontSize: '0.9rem' }}>{error}</div>
      )}

      {/* Workstation Grid Cards */}
      {!loading && !error && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))', gap: '1.25rem' }}>
          {filtered.map(w => (
            <div key={w.employeeId} style={{ background: '#ffffff', borderRadius: '16px', border: '1px solid #e2e8f0', padding: '1.25rem', boxShadow: '0 2px 8px rgba(0,0,0,0.02)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.875rem' }}>
                <div>
                  <div style={{ fontSize: '1rem', fontWeight: 800, color: '#0f172a' }}>{w.name}</div>
                  <div style={{ fontSize: '0.75rem', color: '#64748b', fontFamily: 'monospace' }}>{w.employeeCode} • {w.department}</div>
                </div>
                <span style={{
                  background: w.status === 'active' ? '#dcfce7' : w.status === 'idle' ? '#fef3c7' : '#fee2e2',
                  color: w.status === 'active' ? '#16a34a' : w.status === 'idle' ? '#d97706' : '#dc2626',
                  padding: '0.25rem 0.625rem', borderRadius: '8px', fontSize: '0.75rem', fontWeight: 800
                }}>
                  {w.status === 'active' ? 'Active' : w.status === 'idle' ? 'Idle' : 'Offline'}
                </span>
              </div>

              {/* Active App */}
              <div style={{ background: '#f8fafc', borderRadius: '12px', padding: '0.65rem 0.875rem', marginBottom: '0.625rem', border: '1px solid #f1f5f9' }}>
                <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748b', marginBottom: '0.2rem', display: 'flex', alignItems: 'center', gap: '0.375rem' }}>
                  <Monitor size={14} color="#2563eb" /> Active Application:
                </div>
                <div style={{ fontSize: '0.8125rem', fontWeight: 700, color: '#0f172a', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {w.currentApp ?? 'N/A'}
                </div>
              </div>

              {/* Assigned / Active Task */}
              <div style={{
                background: w.currentTaskStatus === 'in_progress' ? '#eff6ff' : w.currentTaskStatus === 'paused' ? '#fffbeb' : '#f8fafc',
                borderRadius: '12px', padding: '0.65rem 0.875rem', marginBottom: '1rem',
                border: `1px solid ${w.currentTaskStatus === 'in_progress' ? '#bfdbfe' : w.currentTaskStatus === 'paused' ? '#fde68a' : '#f1f5f9'}`
              }}>
                <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748b', marginBottom: '0.2rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: '0.375rem' }}>
                    <CheckSquare size={14} color={w.currentTaskStatus === 'in_progress' ? '#2563eb' : '#64748b'} /> Current Task:
                  </span>
                  {w.currentTaskStatus && (
                    <span style={{
                      fontSize: '0.65rem', fontWeight: 800, padding: '0.1rem 0.4rem', borderRadius: '4px',
                      background: w.currentTaskStatus === 'in_progress' ? '#dbeafe' : w.currentTaskStatus === 'paused' ? '#fef3c7' : '#f1f5f9',
                      color: w.currentTaskStatus === 'in_progress' ? '#2563eb' : w.currentTaskStatus === 'paused' ? '#d97706' : '#64748b',
                    }}>
                      {w.currentTaskStatus === 'in_progress' ? 'WORKING' : w.currentTaskStatus === 'paused' ? 'PAUSED' : 'ASSIGNED'}
                    </span>
                  )}
                </div>
                <div style={{ fontSize: '0.8125rem', fontWeight: 700, color: '#0f172a', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {w.currentTask ?? 'No Active Task'}
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8125rem', color: '#475569', marginBottom: '0.875rem' }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: '0.375rem' }}><Clock size={14} color="#16a34a" /> Active: <strong>{formatSeconds(w.activeSeconds)}</strong></span>
                <span style={{ display: 'flex', alignItems: 'center', gap: '0.375rem' }}><Activity size={14} color="#d97706" /> Idle: <strong>{formatSeconds(w.idleSeconds)}</strong></span>
              </div>

              <div style={{ display: 'flex', gap: '0.5rem', paddingTop: '0.75rem', borderTop: '1px solid #f1f5f9' }}>
                <button
                  onClick={() => handleCapture(w.employeeId)}
                  title={captureErrors[w.employeeId] || (w.status === 'offline' ? 'Employee agent is offline' : 'Capture all open windows now')}
                  disabled={captureStates[w.employeeId] === 'capturing' || w.status === 'offline'}
                  style={{
                    flex: 1, padding: '0.5rem',
                    background: captureStates[w.employeeId] === 'done' ? '#dcfce7' : captureStates[w.employeeId] === 'error' ? '#fee2e2' : '#eff6ff',
                    border: `1px solid ${captureStates[w.employeeId] === 'done' ? '#86efac' : captureStates[w.employeeId] === 'error' ? '#fca5a5' : '#dbeafe'}`,
                    borderRadius: '8px', fontSize: '0.75rem', fontWeight: 800,
                    color: captureStates[w.employeeId] === 'done' ? '#16a34a' : captureStates[w.employeeId] === 'error' ? '#dc2626' : '#2563eb',
                    cursor: (w.status === 'offline' || captureStates[w.employeeId] === 'capturing') ? 'not-allowed' : 'pointer',
                    opacity: w.status === 'offline' ? 0.5 : 1,
                    transition: 'all 0.2s',
                  }}
                >
                  {captureStates[w.employeeId] === 'capturing' ? 'Sending...' :
                   captureStates[w.employeeId] === 'done' ? 'Sent!' :
                   captureStates[w.employeeId] === 'error' ? `${captureErrors[w.employeeId] || 'Failed'}` :
                   'Capture Screen'}
                </button>
                <button
                  onClick={() => navigate('/employees/' + w.employeeId)}
                  style={{
                    flex: 1, padding: '0.5rem', background: '#f8fafc',
                    border: '1px solid #e2e8f0', borderRadius: '8px',
                    fontSize: '0.75rem', fontWeight: 700, color: '#475569', cursor: 'pointer',
                    transition: 'all 0.12s ease'
                  }}
                  onMouseEnter={e => {
                    (e.currentTarget as HTMLElement).style.background = '#eff2fe';
                    (e.currentTarget as HTMLElement).style.color = '#3c50e0';
                    (e.currentTarget as HTMLElement).style.borderColor = '#dbe4fe';
                  }}
                  onMouseLeave={e => {
                    (e.currentTarget as HTMLElement).style.background = '#f8fafc';
                    (e.currentTarget as HTMLElement).style.color = '#475569';
                    (e.currentTarget as HTMLElement).style.borderColor = '#e2e8f0';
                  }}
                >
                  View Profile
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
