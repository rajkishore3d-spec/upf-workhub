import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../lib/api';
import { useSSE } from '../../hooks/useSSE';
import {
  Clock, CheckSquare, TrendingUp, Play, Pause, AlertCircle, ChevronRight,
  ExternalLink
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
}

interface DailyReport {
  activeHours: number;
  idleHours: number;
  tasksTotal: number;
  tasksCompleted: number;
  dailyScore: number | null;
  tier: string | null;
}

export default function EmployeeDashboard() {
  const [activeSeconds, setActiveSeconds] = useState(0);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [daily, setDaily] = useState<DailyReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [starting, setStarting] = useState<string | null>(null);

  const fetchData = useCallback(() => {
    Promise.all([
      api.get('/tasks'),
      api.get('/reports/employee-daily'),
    ]).then(([tasksRes, dailyRes]: any[]) => {
      setTasks(tasksRes.data.tasks || []);
      const d = dailyRes.data;
      setDaily(d);
      // Seed live timer from real active hours
      if (d?.activeHours) setActiveSeconds(Math.round(d.activeHours * 3600));
    }).catch(() => {}).finally(() => setLoading(false));
  }, []);

  // Fetch real data on mount
  useEffect(() => {
    fetchData();
  }, [fetchData]);

  useSSE({
    task_updated: () => { fetchData(); },
    notification_created: () => { fetchData(); },
    activity_update: () => { fetchData(); },
    session_started: () => { fetchData(); },
    session_ended: () => { fetchData(); },
  });

  // Live active timer fallback
  useEffect(() => {
    const interval = setInterval(() => setActiveSeconds(prev => prev + 1), 1000);
    return () => clearInterval(interval);
  }, []);

  // Sync active seconds from Electron agent when running desktop app
  useEffect(() => {
    if ((window as any).electronAgent?.onUpdate) {
      (window as any).electronAgent.onUpdate((data: any) => {
        if (typeof data.activeSeconds === 'number' && data.activeSeconds > 0) {
          setActiveSeconds(data.activeSeconds);
        }
      });
    }
  }, []);

  // 15s polling interval guarantees web and desktop EXE data stay in sync
  useEffect(() => {
    const poll = setInterval(() => {
      fetchData();
    }, 15000);
    return () => clearInterval(poll);
  }, [fetchData]);

  const formatHM = (sec: number) => {
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    return `${h.toString().padStart(2, '0')}h ${m.toString().padStart(2, '0')}m`;
  };

  const handleStart = async (taskId: string) => {
    setStarting(taskId);
    try {
      await api.patch(`/tasks/${taskId}/start`);
      setTasks(prev => prev.map(t => t.id === taskId ? { ...t, status: 'in_progress' } : t));
    } catch { /* ignore */ }
    finally { setStarting(null); }
  };

  const handlePause = async (taskId: string) => {
    setStarting(taskId);
    try {
      await api.patch(`/tasks/${taskId}/pause`);
      setTasks(prev => prev.map(t => t.id === taskId ? { ...t, status: 'paused' } : t));
    } catch { /* ignore */ }
    finally { setStarting(null); }
  };

  const handleResume = async (taskId: string) => {
    setStarting(taskId);
    try {
      await api.patch(`/tasks/${taskId}/resume`);
      setTasks(prev => prev.map(t => t.id === taskId ? { ...t, status: 'in_progress' } : t));
    } catch { /* ignore */ }
    finally { setStarting(null); }
  };

  const priorityBadge = (p: string) => {
    if (p === 'high') return { bg: '#fee2e2', color: '#dc2626', label: 'HIGH' };
    if (p === 'low') return { bg: '#f1f5f9', color: '#64748b', label: 'LOW' };
    return { bg: '#fef3c7', color: '#d97706', label: 'NORMAL' };
  };

  const statusBadge = (s: string) => {
    if (s === 'in_progress') return { bg: '#dbeafe', color: '#2563eb', label: 'In Progress' };
    if (s === 'paused') return { bg: '#fef3c7', color: '#d97706', label: 'Paused' };
    if (s === 'submitted') return { bg: '#f3e8ff', color: '#9333ea', label: 'Submitted' };
    if (s === 'approved') return { bg: '#dcfce7', color: '#16a34a', label: 'Done' };
    if (s === 'revision_required') return { bg: '#fee2e2', color: '#dc2626', label: 'Revision' };
    return { bg: '#f1f5f9', color: '#64748b', label: 'Pending' };
  };

  const activeTasks = tasks.filter(t => ['pending', 'in_progress', 'paused', 'revision_required'].includes(t.status));
  const completedCount = daily?.tasksCompleted ?? tasks.filter(t => t.status === 'approved').length;
  const totalCount = daily?.tasksTotal ?? tasks.length;
  const progress = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;
  const scoreDisplay = daily?.dailyScore != null ? `${daily.dailyScore}%` : 'N/A';
  const tierColor = daily?.tier === 'Excellent' ? '#2563eb' : daily?.tier === 'Good' ? '#16a34a' : '#d97706';
  const idleDisplay = daily?.idleHours != null ? formatHM(Math.round(daily.idleHours * 3600)) : '00h 00m';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.75rem', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>

      {/* Needs Attention / Proof Submission Alert Banner */}
      {tasks.some(t => ['in_progress', 'paused', 'revision_required'].includes(t.status)) && (
        <div style={{
          background: 'linear-gradient(135deg, #fffbeb 0%, #fef3c7 100%)',
          border: '1.5px solid #fde68a', borderRadius: '16px', padding: '1rem 1.25rem',
          display: 'flex', justifyContent: 'space-between', alignItems: 'center',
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
                You have active tasks in progress. Remember to submit your completed work count &amp; link to receive daily performance credit.
              </div>
            </div>
          </div>
          <Link
            to="/my-tasks"
            style={{
              padding: '0.55rem 1rem', borderRadius: '10px', background: '#d97706',
              border: 'none', color: 'white', fontWeight: 800, fontSize: '0.8rem',
              textDecoration: 'none', display: 'flex', alignItems: 'center', gap: '0.35rem',
              boxShadow: '0 2px 8px rgba(217, 119, 6, 0.3)', flexShrink: 0
            }}
          >
            Submit Work Now <ChevronRight size={14} />
          </Link>
        </div>
      )}

      {/* ROW 1: 4 KEY METRIC CARDS */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '1.25rem' }}>

        <div className="saas-card" style={{ display: 'flex', alignItems: 'center', gap: '1.25rem', padding: '1.35rem' }}>
          <div style={{ width: '48px', height: '48px', borderRadius: '14px', background: '#dcfce7', color: '#16a34a', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <Clock size={24} />
          </div>
          <div>
            <div style={{ fontSize: '0.8125rem', color: '#64748b', fontWeight: 600 }}>Active Time</div>
            <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#0f172a', lineHeight: 1.2 }}>{formatHM(activeSeconds)}</div>
            <div style={{ fontSize: '0.75rem', color: '#94a3b8' }}>Today (Live)</div>
          </div>
        </div>

        <div className="saas-card" style={{ display: 'flex', alignItems: 'center', gap: '1.25rem', padding: '1.35rem' }}>
          <div style={{ width: '48px', height: '48px', borderRadius: '14px', background: '#dbeafe', color: '#2563eb', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <CheckSquare size={24} />
          </div>
          <div>
            <div style={{ fontSize: '0.8125rem', color: '#2563eb', fontWeight: 700 }}>Tasks Completed</div>
            <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#0f172a', lineHeight: 1.2 }}>{completedCount} / {totalCount}</div>
            <div style={{ fontSize: '0.75rem', color: '#94a3b8' }}>Today</div>
          </div>
        </div>

        <div className="saas-card" style={{ display: 'flex', alignItems: 'center', gap: '1.25rem', padding: '1.35rem' }}>
          <div style={{ width: '48px', height: '48px', borderRadius: '14px', background: '#f3e8ff', color: '#9333ea', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <TrendingUp size={24} />
          </div>
          <div>
            <div style={{ fontSize: '0.8125rem', color: '#64748b', fontWeight: 600 }}>Today's Score</div>
            <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#0f172a', lineHeight: 1.2 }}>{scoreDisplay}</div>
            {daily?.tier && (
              <div style={{ fontSize: '0.75rem', color: tierColor, fontWeight: 700 }}>{daily.tier}</div>
            )}
          </div>
        </div>

        <div className="saas-card" style={{ display: 'flex', alignItems: 'center', gap: '1.25rem', padding: '1.35rem' }}>
          <div style={{ position: 'relative', width: '52px', height: '52px', flexShrink: 0 }}>
            <svg width="52" height="52" viewBox="0 0 36 36">
              <path d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" fill="none" stroke="#e2e8f0" strokeWidth="3.8" />
              <path d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" fill="none" stroke="#f59e0b" strokeWidth="3.8" strokeDasharray={`${progress}, 100`} />
            </svg>
            <span style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.75rem', fontWeight: 800, color: '#0f172a' }}>{progress}%</span>
          </div>
          <div>
            <div style={{ fontSize: '0.8125rem', color: '#64748b', fontWeight: 600 }}>Task Progress</div>
            <div style={{ fontSize: '1.1rem', fontWeight: 800, color: '#0f172a', lineHeight: 1.2, marginTop: '2px' }}>{progress}% Done</div>
          </div>
        </div>

      </div>

      {/* ROW 2: TODAY'S TASKS + SESSION SUMMARY */}
      <div style={{ display: 'grid', gridTemplateColumns: '1.8fr 1fr', gap: '1.5rem', alignItems: 'start' }}>

        {/* TODAY'S TASKS */}
        <div className="saas-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
            <h3 style={{ fontSize: '1.15rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>Today's Tasks</h3>
            <Link to="/my-tasks" style={{ fontSize: '0.8125rem', fontWeight: 700, color: '#2563eb', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
              View All <ChevronRight size={14} />
            </Link>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.875rem' }}>
            {loading ? (
              <div style={{ textAlign: 'center', color: '#64748b', padding: '2rem', fontSize: '0.875rem' }}>Loading tasks...</div>
            ) : activeTasks.length === 0 ? (
              <div style={{ textAlign: 'center', color: '#64748b', padding: '2rem', fontSize: '0.875rem' }}>
                No active tasks for today. 
              </div>
            ) : activeTasks.slice(0, 5).map(task => {
              const pb = priorityBadge(task.priority);
              const sb = statusBadge(task.status);
              const isActive = task.status === 'in_progress';
              return (
                <div key={task.id} style={{
                  display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                  padding: '1rem 1.125rem',
                  background: isActive ? '#eff6ff' : '#f8fafc',
                  borderRadius: '14px',
                  border: `1px solid ${isActive ? '#bfdbfe' : '#e2e8f0'}`
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flex: 1, minWidth: 0 }}>
                    <span style={{ background: pb.bg, color: pb.color, padding: '0.2rem 0.5rem', borderRadius: '6px', fontSize: '0.7rem', fontWeight: 800, flexShrink: 0 }}>
                      {pb.label}
                    </span>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 800, color: '#0f172a', fontSize: '0.9rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {task.title}
                      </div>
                      <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '2px' }}>
                        {task.category?.name || 'General'}
                        {task.deadline && ` • Due: ${new Date(task.deadline).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}`}
                        {task.targetCount && ` • Target: ${task.targetCount} ${task.targetUnit || 'units'}`}
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexShrink: 0 }}>
                    <span style={{ background: sb.bg, color: sb.color, padding: '0.2rem 0.5rem', borderRadius: '6px', fontSize: '0.75rem', fontWeight: 700 }}>
                      {sb.label}
                    </span>
                    {task.status === 'pending' && (
                      <button
                        title="Start Task"
                        onClick={() => handleStart(task.id)}
                        disabled={starting === task.id}
                        style={{
                          width: '32px', height: '32px', borderRadius: '50%',
                          background: '#2563eb', border: 'none', color: 'white',
                          display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer',
                          opacity: starting === task.id ? 0.6 : 1
                        }}
                      >
                        <Play size={13} fill="currentColor" />
                      </button>
                    )}
                    {task.status === 'in_progress' && (
                      <button
                        title="Pause Task"
                        onClick={() => handlePause(task.id)}
                        disabled={starting === task.id}
                        style={{
                          width: '32px', height: '32px', borderRadius: '50%',
                          background: '#f59e0b', border: 'none', color: 'white',
                          display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer',
                          opacity: starting === task.id ? 0.6 : 1
                        }}
                      >
                        <Pause size={13} fill="currentColor" />
                      </button>
                    )}
                    {task.status === 'paused' && (
                      <button
                        title="Resume Task"
                        onClick={() => handleResume(task.id)}
                        disabled={starting === task.id}
                        style={{
                          width: '32px', height: '32px', borderRadius: '50%',
                          background: '#2563eb', border: 'none', color: 'white',
                          display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer',
                          opacity: starting === task.id ? 0.6 : 1
                        }}
                      >
                        <Play size={13} fill="currentColor" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Progress Bar */}
          <div style={{ marginTop: '1.5rem', paddingTop: '1.25rem', borderTop: '1px solid #e2e8f0' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8125rem', fontWeight: 700, color: '#475569', marginBottom: '0.5rem' }}>
              <span>Daily Progress</span>
              <span>{completedCount} / {totalCount} Tasks Completed</span>
            </div>
            <div style={{ height: '8px', width: '100%', borderRadius: '999px', background: '#e2e8f0', overflow: 'hidden' }}>
              <div style={{ width: `${progress}%`, height: '100%', background: '#2563eb', borderRadius: '999px', transition: 'width 0.5s ease' }} />
            </div>
          </div>
        </div>

        {/* RIGHT: SESSION SUMMARY */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>

          <div className="saas-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
              <h3 style={{ fontSize: '1rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>Work Session</h3>
              <span style={{ background: '#dcfce7', color: '#16a34a', padding: '0.2rem 0.5rem', borderRadius: '6px', fontSize: '0.75rem', fontWeight: 800 }}>Live</span>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.875rem', fontSize: '0.875rem', marginBottom: '1.25rem' }}>
              {[
                { label: 'Active Time', value: formatHM(activeSeconds), color: '#16a34a' },
                { label: 'Idle Time', value: idleDisplay, color: '#d97706' },
                { label: 'Tasks Assigned', value: `${totalCount}`, color: '#2563eb' },
                { label: 'Daily Score', value: scoreDisplay, color: daily?.dailyScore && daily.dailyScore >= 80 ? '#16a34a' : '#d97706' },
              ].map(item => (
                <div key={item.label} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: '0.625rem', borderBottom: '1px solid #f1f5f9' }}>
                  <span style={{ color: '#64748b', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <Clock size={14} /> {item.label}
                  </span>
                  <span style={{ fontWeight: 800, color: item.color }}>{item.value}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Quick Links */}
          <div className="saas-card">
            <h3 style={{ fontSize: '1rem', fontWeight: 800, color: '#0f172a', margin: '0 0 1rem' }}>Quick Actions</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              {[
                { label: 'View All Tasks', href: '/my-tasks' },
                { label: 'My Snapshots', href: '/my-screenshots' },
                { label: 'Performance', href: '/my-performance' },
                { label: 'My Goals', href: '/my-goals' },
              ].map(link => (
                <Link
                  key={link.label}
                  to={link.href}
                  style={{
                    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                    padding: '0.625rem 0.875rem', background: '#f8fafc', borderRadius: '10px',
                    border: '1px solid #e2e8f0', fontSize: '0.8125rem', fontWeight: 700,
                    color: '#334155', textDecoration: 'none',
                    transition: 'background 0.15s'
                  }}
                >
                  {link.label}
                  <ChevronRight size={14} color="#94a3b8" />
                </Link>
              ))}
            </div>
          </div>

        </div>
      </div>

      {/* BOTTOM REMINDER BANNER */}
      <div style={{
        background: '#eff6ff', border: '1px solid #dbeafe', borderRadius: '16px',
        padding: '1.25rem 1.75rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.875rem' }}>
          <AlertCircle size={22} color="#2563eb" />
          <div style={{ fontSize: '0.875rem', color: '#1e293b' }}>
            <strong style={{ color: '#1d4ed8' }}>Reminder:</strong> Please submit your work and result count when completing each task.
          </div>
        </div>
        <a href="/my-tasks" className="btn btn-outline" style={{ borderRadius: '999px', fontSize: '0.8125rem', textDecoration: 'none', padding: '0.5rem 1rem', border: '1px solid #2563eb', color: '#2563eb', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.375rem' }}>
          View Tasks <ExternalLink size={14} />
        </a>
      </div>

    </div>
  );
}

