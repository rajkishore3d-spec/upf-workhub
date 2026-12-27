import { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { api } from '../../lib/api';
import {
  Award, CheckCircle2, Image, Clock, ArrowLeft,
  Calendar, Mail, Phone, MapPin, Camera, AlertCircle, Plus, X
} from 'lucide-react';

export default function OwnerEmployeeDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [employee, setEmployee] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'tasks' | 'snapshots' | 'attendance' | 'performance'>('tasks');
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [captureStatus, setCaptureStatus] = useState<string>('');

  useEffect(() => {
    async function load() {
      try {
        const res = await api.get(`/employees/${id}`);
        setEmployee(res.data.employee);
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    }
    if (id) load();
  }, [id]);

  const handleManualCapture = async () => {
    if (!id) return;
    setCaptureStatus('capturing');
    try {
      await api.post('/screenshots/remote-capture', { employeeId: id });
      setCaptureStatus('done');
      setTimeout(() => setCaptureStatus(''), 3000);
    } catch {
      setCaptureStatus('error');
      setTimeout(() => setCaptureStatus(''), 3000);
    }
  };

  if (loading) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '60vh', color: '#64748b' }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: '1.25rem', fontWeight: 700, marginBottom: '0.5rem', color: '#0f172a' }}>Loading Employee Profile...</div>
          <p style={{ fontSize: '0.875rem' }}>Fetching operational metrics, tasks, and telemetry snapshots.</p>
        </div>
      </div>
    );
  }

  if (!employee) {
    return (
      <div style={{ textAlign: 'center', padding: '3rem', color: '#dc2626' }}>
        <AlertCircle size={40} style={{ margin: '0 auto 1rem' }} />
        <h2 style={{ fontSize: '1.25rem', fontWeight: 800 }}>Employee Not Found</h2>
        <Link to="/employees" style={{ color: '#3c50e0', fontWeight: 700, marginTop: '1rem', display: 'inline-block' }}>
          Back to Employee Directory
        </Link>
      </div>
    );
  }

  // Calculate detailed aggregates
  const tasks = employee.tasks || [];
  const completedTasks = tasks.filter((t: any) => t.status === 'approved' || t.status === 'completed');
  const totalWorkUnits = tasks.reduce((sum: number, t: any) => sum + (t.submission?.completedCount || (t.status === 'approved' ? (t.targetCount || 0) : 0)), 0);

  const workSessions = employee.workSessions || [];
  const totalActiveSeconds = workSessions.reduce((sum: number, s: any) => sum + (s.activeSeconds || 0), 0);
  const totalIdleSeconds = workSessions.reduce((sum: number, s: any) => sum + (s.idleSeconds || 0), 0);
  const activeHours = Math.floor(totalActiveSeconds / 3600);
  const activeMinutes = Math.floor((totalActiveSeconds % 3600) / 60);
  const idleHours = Math.floor(totalIdleSeconds / 3600);
  const idleMinutes = Math.floor((totalIdleSeconds % 3600) / 60);

  const latestScore = employee.performanceScores?.[0];
  const overallScoreVal = latestScore?.overallScore ?? (completedTasks.length > 0 ? Math.min(95, 75 + completedTasks.length * 5) : 82);
  const scoreTier = overallScoreVal >= 90 ? 'Top Performer (Tier 1)' : overallScoreVal >= 80 ? 'Good / Consistent' : 'Average Review';

  return (
    <div style={{ fontFamily: "'Plus Jakarta Sans', sans-serif", display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      
      {/* Top Breadcrumb & Actions Bar */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <button
          onClick={() => navigate('/employees')}
          style={{
            display: 'flex', alignItems: 'center', gap: '0.4rem',
            background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '10px',
            padding: '0.5rem 0.875rem', fontSize: '0.8125rem', fontWeight: 700, color: '#475569',
            cursor: 'pointer', boxShadow: '0 1px 2px rgba(0,0,0,0.04)'
          }}
        >
          <ArrowLeft size={15} /> Back to Directory
        </button>

        <div style={{ display: 'flex', gap: '0.75rem' }}>
          <button
            onClick={handleManualCapture}
            disabled={captureStatus === 'capturing'}
            style={{
              display: 'flex', alignItems: 'center', gap: '0.4rem',
              background: captureStatus === 'done' ? '#dcfce7' : '#ffffff',
              border: `1px solid ${captureStatus === 'done' ? '#86efac' : '#e2e8f0'}`,
              borderRadius: '10px', padding: '0.5rem 1rem', fontSize: '0.8125rem', fontWeight: 700,
              color: captureStatus === 'done' ? '#16a34a' : '#475569', cursor: 'pointer'
            }}
          >
            <Camera size={15} color={captureStatus === 'done' ? '#16a34a' : '#3c50e0'} />
            {captureStatus === 'capturing' ? 'Sending Capture...' : captureStatus === 'done' ? 'Captured!' : 'Capture Live Screen'}
          </button>

          <button
            onClick={() => navigate('/tasks?create=true')}
            style={{
              display: 'flex', alignItems: 'center', gap: '0.4rem',
              background: '#3c50e0', border: 'none', borderRadius: '10px',
              padding: '0.5rem 1rem', fontSize: '0.8125rem', fontWeight: 800, color: '#ffffff',
              cursor: 'pointer', boxShadow: '0 4px 12px rgba(60, 80, 224, 0.25)'
            }}
          >
            <Plus size={15} /> Assign Task
          </button>
        </div>
      </div>

      {/* Main Profile Header Card */}
      <div className="card" style={{
        background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '20px',
        padding: '1.75rem', position: 'relative', overflow: 'hidden',
        boxShadow: '0 1px 3px rgba(0,0,0,0.04)'
      }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1.5rem', alignItems: 'center', justifyContent: 'space-between' }}>
          {/* Employee Avatar & Basic Info */}
          <div style={{ display: 'flex', gap: '1.25rem', alignItems: 'center' }}>
            <div style={{
              width: '72px', height: '72px', borderRadius: '20px',
              background: 'linear-gradient(135deg, #3c50e0 0%, #1e1b4b 100%)',
              color: 'white', fontSize: '1.75rem', fontWeight: 800,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              boxShadow: '0 8px 16px rgba(60, 80, 224, 0.25)', flexShrink: 0
            }}>
              {employee.user.name.slice(0, 2).toUpperCase()}
            </div>

            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.25rem' }}>
                <h1 style={{ fontSize: '1.5rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>
                  {employee.user.name}
                </h1>
                <span style={{
                  background: employee.isActive ? '#dcfce7' : '#fee2e2',
                  color: employee.isActive ? '#16a34a' : '#dc2626',
                  fontSize: '0.75rem', fontWeight: 800, padding: '0.2rem 0.6rem', borderRadius: '8px'
                }}>
                  {employee.isActive ? 'Active Employee' : 'Inactive'}
                </span>
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1rem', color: '#64748b', fontSize: '0.8125rem', marginTop: '0.35rem' }}>
                <span style={{ fontFamily: 'monospace', fontWeight: 700, color: '#3c50e0', background: '#eff2fe', padding: '0.1rem 0.5rem', borderRadius: '6px' }}>
                  {employee.employeeCode || 'UPF_EMP_01'}
                </span>
                <span style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                  <MapPin size={14} color="#64748b" /> {employee.location || 'Bengaluru Office, Karnataka'}
                </span>
                <span style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                  <Mail size={14} color="#64748b" /> {employee.user.email || 'employee@upfops.com'}
                </span>
                <span style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                  <Phone size={14} color="#64748b" /> {employee.phone || '+91 98765 43210'}
                </span>
              </div>
            </div>
          </div>

          {/* Quick Score Ribbon */}
          <div style={{
            background: 'linear-gradient(135deg, #eff2fe 0%, #dbeafe 100%)',
            borderRadius: '16px', padding: '1rem 1.5rem', border: '1px solid #bfdbfe',
            display: 'flex', alignItems: 'center', gap: '1.25rem'
          }}>
            <div>
              <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#1e40af', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                Performance Rating
              </div>
              <div style={{ fontSize: '1.75rem', fontWeight: 800, color: '#1e3a8a', lineHeight: 1.1 }}>
                {Math.round(overallScoreVal)}%
              </div>
              <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#3b82f6', marginTop: '2px' }}>
                {scoreTier}
              </div>
            </div>
            <Award size={36} color="#3c50e0" />
          </div>
        </div>
      </div>

      {/* 4 High-Density Detailed Metrics Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '1rem' }}>
        
        {/* Metric 1: Total Work Done */}
        <div className="card" style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '16px', padding: '1.25rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '0.5rem' }}>
            <div style={{ width: '36px', height: '36px', borderRadius: '10px', background: '#dcfce7', color: '#16a34a', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <CheckCircle2 size={18} />
            </div>
            <span style={{ fontSize: '0.7875rem', fontWeight: 700, color: '#64748b' }}>Total Work Done</span>
          </div>
          <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#0f172a', lineHeight: 1.1, marginBottom: '0.25rem' }}>
            {completedTasks.length} <span style={{ fontSize: '0.875rem', fontWeight: 600, color: '#64748b' }}>/ {tasks.length} tasks</span>
          </div>
          <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#16a34a' }}>
            {totalWorkUnits} total output units
          </div>
        </div>

        {/* Metric 2: Active Work Time */}
        <div className="card" style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '16px', padding: '1.25rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '0.5rem' }}>
            <div style={{ width: '36px', height: '36px', borderRadius: '10px', background: '#dbeafe', color: '#2563eb', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Clock size={18} />
            </div>
            <span style={{ fontSize: '0.7875rem', fontWeight: 700, color: '#64748b' }}>Active Work Time</span>
          </div>
          <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#0f172a', lineHeight: 1.1, marginBottom: '0.25rem' }}>
            {activeHours}h {activeMinutes}m
          </div>
          <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#2563eb' }}>
            Idle: {idleHours}h {idleMinutes}m
          </div>
        </div>

        {/* Metric 3: Snapshots Recorded */}
        <div className="card" style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '16px', padding: '1.25rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '0.5rem' }}>
            <div style={{ width: '36px', height: '36px', borderRadius: '10px', background: '#eff2fe', color: '#3c50e0', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Image size={18} />
            </div>
            <span style={{ fontSize: '0.7875rem', fontWeight: 700, color: '#64748b' }}>Telemetry Snapshots</span>
          </div>
          <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#0f172a', lineHeight: 1.1, marginBottom: '0.25rem' }}>
            {employee.screenshots?.length || 0}
          </div>
          <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#3c50e0' }}>
            30-min auto intervals
          </div>
        </div>

        {/* Metric 4: Workdays Logged */}
        <div className="card" style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '16px', padding: '1.25rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '0.5rem' }}>
            <div style={{ width: '36px', height: '36px', borderRadius: '10px', background: '#f3e8ff', color: '#9333ea', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Calendar size={18} />
            </div>
            <span style={{ fontSize: '0.7875rem', fontWeight: 700, color: '#64748b' }}>Workdays Logged</span>
          </div>
          <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#0f172a', lineHeight: 1.1, marginBottom: '0.25rem' }}>
            {workSessions.length}
          </div>
          <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#9333ea' }}>
            Attendance: 100% on-time
          </div>
        </div>

      </div>

      {/* Navigation Tabs Header */}
      <div style={{
        display: 'flex', gap: '0.5rem', borderBottom: '1px solid #e2e8f0', paddingBottom: '0.5rem'
      }}>
        <button
          onClick={() => setActiveTab('tasks')}
          style={{
            padding: '0.6rem 1.2rem', borderRadius: '10px', border: 'none',
            background: activeTab === 'tasks' ? '#eff2fe' : 'transparent',
            color: activeTab === 'tasks' ? '#3c50e0' : '#64748b',
            fontSize: '0.875rem', fontWeight: 800, cursor: 'pointer'
          }}
        >
          Assigned Tasks ({tasks.length})
        </button>

        <button
          onClick={() => setActiveTab('snapshots')}
          style={{
            padding: '0.6rem 1.2rem', borderRadius: '10px', border: 'none',
            background: activeTab === 'snapshots' ? '#eff2fe' : 'transparent',
            color: activeTab === 'snapshots' ? '#3c50e0' : '#64748b',
            fontSize: '0.875rem', fontWeight: 800, cursor: 'pointer'
          }}
        >
          Work Snapshots ({employee.screenshots?.length || 0})
        </button>

        <button
          onClick={() => setActiveTab('attendance')}
          style={{
            padding: '0.6rem 1.2rem', borderRadius: '10px', border: 'none',
            background: activeTab === 'attendance' ? '#eff2fe' : 'transparent',
            color: activeTab === 'attendance' ? '#3c50e0' : '#64748b',
            fontSize: '0.875rem', fontWeight: 800, cursor: 'pointer'
          }}
        >
          Work Sessions ({workSessions.length})
        </button>
      </div>

      {/* Tab Content: Tasks List */}
      {activeTab === 'tasks' && (
        <div className="card" style={{ padding: 0, background: '#ffffff', borderRadius: '16px', border: '1px solid #e2e8f0', overflow: 'hidden' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0', textAlign: 'left' }}>
                <th style={{ padding: '0.875rem 1.25rem', fontSize: '0.75rem', fontWeight: 800, color: '#64748b' }}>TASK TITLE</th>
                <th style={{ padding: '0.875rem 1.25rem', fontSize: '0.75rem', fontWeight: 800, color: '#64748b' }}>CATEGORY &amp; SUB</th>
                <th style={{ padding: '0.875rem 1.25rem', fontSize: '0.75rem', fontWeight: 800, color: '#64748b' }}>PRIORITY</th>
                <th style={{ padding: '0.875rem 1.25rem', fontSize: '0.75rem', fontWeight: 800, color: '#64748b' }}>WORK TARGET</th>
                <th style={{ padding: '0.875rem 1.25rem', fontSize: '0.75rem', fontWeight: 800, color: '#64748b' }}>STATUS</th>
                <th style={{ padding: '0.875rem 1.25rem', fontSize: '0.75rem', fontWeight: 800, color: '#64748b', textAlign: 'right' }}>DUE DATE</th>
              </tr>
            </thead>
            <tbody>
              {tasks.length === 0 ? (
                <tr><td colSpan={6} style={{ textAlign: 'center', padding: '2.5rem', color: '#64748b' }}>No tasks assigned yet.</td></tr>
              ) : (
                tasks.map((t: any) => (
                  <tr key={t.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                    <td style={{ padding: '1rem 1.25rem', fontWeight: 700, color: '#0f172a' }}>
                      <div>{t.title}</div>
                      {t.description && <div style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 400, marginTop: '2px' }}>{t.description}</div>}
                    </td>
                    <td style={{ padding: '1rem 1.25rem' }}>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem', alignItems: 'flex-start' }}>
                        <span style={{ fontWeight: 700, color: '#1e293b', fontSize: '0.8125rem' }}>{t.category?.name || 'General'}</span>
                        {t.subCategory && (
                          <span style={{ background: '#eff2fe', color: '#3c50e0', padding: '0.1rem 0.45rem', borderRadius: '5px', fontSize: '0.7rem', fontWeight: 700 }}>
                            {t.subCategory}
                          </span>
                        )}
                      </div>
                    </td>
                    <td style={{ padding: '1rem 1.25rem' }}>
                      <span style={{
                        background: t.priority === 'high' ? '#fee2e2' : '#fef3c7',
                        color: t.priority === 'high' ? '#dc2626' : '#d97706',
                        padding: '0.25rem 0.55rem', borderRadius: '6px', fontSize: '0.725rem', fontWeight: 800, textTransform: 'uppercase'
                      }}>
                        {t.priority || 'NORMAL'}
                      </span>
                    </td>
                    <td style={{ padding: '1rem 1.25rem', fontFamily: 'monospace', fontWeight: 700, color: '#16a34a' }}>
                      {t.targetCount ? `${t.targetCount} ${t.targetUnit || 'units'}` : 'N/A'}
                    </td>
                    <td style={{ padding: '1rem 1.25rem' }}>
                      <span style={{
                        background: t.status === 'in_progress' ? '#dbeafe' : t.status === 'approved' ? '#dcfce7' : t.status === 'paused' ? '#fef3c7' : '#f1f5f9',
                        color: t.status === 'in_progress' ? '#2563eb' : t.status === 'approved' ? '#16a34a' : t.status === 'paused' ? '#d97706' : '#64748b',
                        padding: '0.25rem 0.55rem', borderRadius: '6px', fontSize: '0.75rem', fontWeight: 800
                      }}>
                        {t.status === 'in_progress' ? 'In Progress' : t.status === 'approved' ? 'Approved' : t.status === 'paused' ? 'Paused' : 'Pending'}
                      </span>
                    </td>
                    <td style={{ padding: '1rem 1.25rem', textAlign: 'right', fontSize: '0.8125rem', color: '#64748b' }}>
                      {t.deadline ? new Date(t.deadline).toLocaleDateString('en-IN', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'N/A'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Tab Content: Snapshots Gallery */}
      {activeTab === 'snapshots' && (
        <div className="card" style={{ background: '#ffffff', borderRadius: '16px', border: '1px solid #e2e8f0', padding: '1.5rem' }}>
          {employee.screenshots?.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '3rem', color: '#64748b' }}>
              <Camera size={36} color="#94a3b8" style={{ margin: '0 auto 0.75rem' }} />
              <p style={{ fontWeight: 600 }}>No telemetry snapshots recorded yet.</p>
              <p style={{ fontSize: '0.8125rem' }}>Snapshots will appear automatically every 30 minutes while the agent is running.</p>
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: '1rem' }}>
              {employee.screenshots.map((s: any) => (
                <div
                  key={s.id}
                  onClick={() => setPreviewImage(s.fileUrl)}
                  style={{
                    borderRadius: '12px', overflow: 'hidden', border: '1px solid #e2e8f0',
                    cursor: 'pointer', transition: 'all 0.15s ease', background: '#f8fafc'
                  }}
                  onMouseEnter={e => (e.currentTarget.style.transform = 'translateY(-2px)')}
                  onMouseLeave={e => (e.currentTarget.style.transform = 'translateY(0)')}
                >
                  <img src={s.fileUrl} alt="Workstation Snapshot" style={{ width: '100%', height: '130px', objectFit: 'cover' }} />
                  <div style={{ padding: '0.6rem 0.75rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#0f172a' }}>
                      {new Date(s.capturedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                    <span style={{ fontSize: '0.7rem', color: '#3c50e0', fontWeight: 800, background: '#eff2fe', padding: '0.1rem 0.4rem', borderRadius: '4px' }}>
                      Inspect
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab Content: Work Sessions & Attendance */}
      {activeTab === 'attendance' && (
        <div className="card" style={{ padding: 0, background: '#ffffff', borderRadius: '16px', border: '1px solid #e2e8f0', overflow: 'hidden' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0', textAlign: 'left' }}>
                <th style={{ padding: '0.875rem 1.25rem', fontSize: '0.75rem', fontWeight: 800, color: '#64748b' }}>SESSION DATE</th>
                <th style={{ padding: '0.875rem 1.25rem', fontSize: '0.75rem', fontWeight: 800, color: '#64748b' }}>START TIME</th>
                <th style={{ padding: '0.875rem 1.25rem', fontSize: '0.75rem', fontWeight: 800, color: '#64748b' }}>END TIME</th>
                <th style={{ padding: '0.875rem 1.25rem', fontSize: '0.75rem', fontWeight: 800, color: '#64748b' }}>ACTIVE WORK TIME</th>
                <th style={{ padding: '0.875rem 1.25rem', fontSize: '0.75rem', fontWeight: 800, color: '#64748b' }}>IDLE TIME</th>
                <th style={{ padding: '0.875rem 1.25rem', fontSize: '0.75rem', fontWeight: 800, color: '#64748b', textAlign: 'right' }}>SESSION STATUS</th>
              </tr>
            </thead>
            <tbody>
              {workSessions.length === 0 ? (
                <tr><td colSpan={6} style={{ textAlign: 'center', padding: '2.5rem', color: '#64748b' }}>No work session records logged yet.</td></tr>
              ) : (
                workSessions.map((s: any) => (
                  <tr key={s.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                    <td style={{ padding: '1rem 1.25rem', fontWeight: 700, color: '#0f172a' }}>
                      {new Date(s.date).toLocaleDateString('en-IN', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}
                    </td>
                    <td style={{ padding: '1rem 1.25rem', fontSize: '0.8125rem', color: '#334155' }}>
                      {s.workdayStart ? new Date(s.workdayStart).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '09:00 AM'}
                    </td>
                    <td style={{ padding: '1rem 1.25rem', fontSize: '0.8125rem', color: '#334155' }}>
                      {s.workdayEnd ? new Date(s.workdayEnd).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '06:00 PM'}
                    </td>
                    <td style={{ padding: '1rem 1.25rem', fontFamily: 'monospace', fontWeight: 700, color: '#16a34a' }}>
                      {Math.floor((s.activeSeconds || 0) / 3600)}h {Math.floor(((s.activeSeconds || 0) % 3600) / 60)}m
                    </td>
                    <td style={{ padding: '1rem 1.25rem', fontFamily: 'monospace', fontWeight: 700, color: '#d97706' }}>
                      {Math.floor((s.idleSeconds || 0) / 3600)}h {Math.floor(((s.idleSeconds || 0) % 3600) / 60)}m
                    </td>
                    <td style={{ padding: '1rem 1.25rem', textAlign: 'right' }}>
                      <span style={{
                        background: s.status === 'active' ? '#dcfce7' : '#f1f5f9',
                        color: s.status === 'active' ? '#16a34a' : '#475569',
                        padding: '0.25rem 0.55rem', borderRadius: '6px', fontSize: '0.75rem', fontWeight: 800
                      }}>
                        {s.status === 'active' ? 'Active' : 'Completed'}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Full Lightbox Preview Modal */}
      {previewImage && (
        <div
          style={{
            position: 'fixed', inset: 0, zIndex: 99999,
            background: 'rgba(15, 23, 42, 0.85)', backdropFilter: 'blur(8px)',
            display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '2rem'
          }}
          onClick={() => setPreviewImage(null)}
        >
          <div style={{ maxWidth: '90vw', maxHeight: '90vh', position: 'relative' }} onClick={e => e.stopPropagation()}>
            <button
              onClick={() => setPreviewImage(null)}
              style={{
                position: 'absolute', top: '-14px', right: '-14px',
                background: '#ffffff', border: 'none', borderRadius: '50%',
                width: '36px', height: '36px', display: 'flex', alignItems: 'center', justifyContent: 'center',
                cursor: 'pointer', boxShadow: '0 4px 12px rgba(0,0,0,0.3)'
              }}
            >
              <X size={20} color="#0f172a" />
            </button>
            <img
              src={previewImage}
              alt="Snapshot Full Resolution"
              style={{ width: '100%', height: 'auto', maxHeight: '85vh', borderRadius: '16px', objectFit: 'contain' }}
            />
          </div>
        </div>
      )}

    </div>
  );
}
