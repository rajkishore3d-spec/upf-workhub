import { useState, useEffect, useRef, useCallback } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { api } from '../lib/api';
import {
  LayoutDashboard, CheckSquare, Briefcase, Award, Bell, User,
  LogOut, ChevronDown, Settings, Activity, Target, CalendarCheck, CheckCircle2
} from 'lucide-react';

export default function EmployeeLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [profileOpen, setProfileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [sessionSeconds, setSessionSeconds] = useState(0);
  const [notifCount, setNotifCount] = useState(0);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [currentTime, setCurrentTime] = useState(new Date());
  // Today's attendance: employees can mark themselves present; the admin can still edit it
  const [attendance, setAttendance] = useState<{ marked: boolean; at?: string; blocked?: boolean } | null>(null);
  const [attendanceBusy, setAttendanceBusy] = useState(false);
  const [attendanceMsg, setAttendanceMsg] = useState('');
  useEffect(() => {
    api.get('/attendance/me')
      .then((r: any) => setAttendance({ marked: !!r.data.marked, at: r.data.record?.updatedAt, blocked: false }))
      .catch(() => setAttendance({ marked: false }));
  }, []);
  const markAttendance = async () => {
    if (attendanceBusy) return;
    setAttendanceBusy(true);
    setAttendanceMsg('');
    try {
      const r = await api.post('/attendance/self');
      setAttendance({ marked: true, at: r.data.record?.updatedAt });
    } catch (err: any) {
      setAttendanceMsg(err.response?.data?.error || 'Could not mark attendance. Please try again.');
    } finally {
      setAttendanceBusy(false);
    }
  };
  const profileRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);

  // Live clock
  useEffect(() => {
    const t = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  // Session timer - fetch today's work session
  useEffect(() => {
    if (!user?.employeeId) return;
    api.get('/reports/employee-daily', { params: { employeeId: user.employeeId } })
      .then((r: any) => {
        const d = r.data;
        if (d.activeHours) setSessionSeconds(Math.round(d.activeHours * 3600));
      }).catch(() => {});

    // Increment every second
    const t = setInterval(() => setSessionSeconds(p => p + 1), 1000);
    return () => clearInterval(t);
  }, [user?.employeeId]);


  // Notifications count
  const fetchNotifs = useCallback(() => {
    api.get('/reports/notifications')
      .then((r: any) => {
        setNotifCount(r.data.unreadCount || 0);
        setNotifications((r.data.notifications || []).slice(0, 10));
      }).catch(() => {});
  }, []);

  useEffect(() => {
    fetchNotifs();
    const t = setInterval(fetchNotifs, 30000);
    return () => clearInterval(t);
  }, [fetchNotifs]);

  // Close dropdowns on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) setProfileOpen(false);
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) setNotifOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const markRead = async (id: string) => {
    await api.patch(`/reports/notifications/${id}/read`).catch(() => {});
    fetchNotifs();
  };

  const markAllRead = async () => {
    await Promise.all(notifications.filter(n => !n.isRead).map(n => api.patch(`/reports/notifications/${n.id}/read`).catch(() => {})));
    fetchNotifs();
  };

  const formatHMS = (sec: number) => {
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = sec % 60;
    return `${h.toString().padStart(2, '0')}h ${m.toString().padStart(2, '0')}m ${s.toString().padStart(2, '0')}s`;
  };

  const initials = user?.name
    ? user.name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2)
    : 'EMP';

  const navItems = [
    { to: '/my-dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/my-tasks', label: 'My Tasks', icon: CheckSquare },
    { to: '/my-activity', label: 'My Activity', icon: Briefcase },
    { to: '/my-screenshots', label: 'Snapshots', icon: Activity },
    { to: '/my-performance', label: 'Performance', icon: Award },
    { to: '/my-goals', label: 'My Goals', icon: Target },
    { to: '/notifications', label: 'Notifications', icon: Bell },
    { to: '/profile', label: 'Profile', icon: User },
  ];

  const dayName = currentTime.toLocaleDateString('en-IN', { weekday: 'long' });
  const dateStr = currentTime.toLocaleDateString('en-IN', { day: '2-digit', month: 'long', year: 'numeric' });
  const timeStr = currentTime.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });

  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: '#f8fafc', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
      {/* Left Sidebar */}
      <aside style={{
        width: '240px', background: '#ffffff', borderRight: '1px solid #e2e8f0',
        display: 'flex', flexDirection: 'column', padding: '1.5rem 1.25rem', flexShrink: 0
      }}>
        {/* Logo */}
        <div style={{ marginBottom: '1.5rem', paddingLeft: '0.25rem', display: 'flex', alignItems: 'center' }}>
          <button type="button" onClick={() => navigate('/my-dashboard')} aria-label="Go to dashboard" title="Go to dashboard" style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', display: 'flex', alignItems: 'center' }}>
<img src="./upf-logo.png" alt="HRC WorkHub" style={{ height: '52px', maxWidth: '180px', objectFit: 'contain' }} />
          </button>
        </div>

        {/* Navigation */}
        <nav style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
          {navItems.map(item => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                style={({ isActive }) => ({
                  display: 'flex', alignItems: 'center', gap: '0.875rem',
                  padding: '0.7rem 1rem', borderRadius: '14px',
                  color: isActive ? '#2563eb' : '#475569',
                  background: isActive ? '#eff6ff' : 'transparent',
                  fontWeight: isActive ? 800 : 600,
                  fontSize: '0.875rem',
                  transition: 'all 0.15s ease', position: 'relative',
                  textDecoration: 'none',
                })}
              >
                <Icon size={17} />
                <span style={{ flex: 1 }}>{item.label}</span>
                {item.to === '/notifications' && notifCount > 0 && (
                  <span style={{
                    background: '#2563eb', color: 'white', fontSize: '0.7rem', fontWeight: 800,
                    minWidth: '18px', height: '18px', borderRadius: '50%', display: 'flex',
                    alignItems: 'center', justifyContent: 'center', padding: '0 2px'
                  }}>
                    {notifCount > 9 ? '9+' : notifCount}
                  </span>
                )}
              </NavLink>
            );
          })}
        </nav>

        {/* Session Card */}
        <div style={{
          background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '16px',
          padding: '1rem', marginTop: '1rem'
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
            <span style={{ fontSize: '0.8125rem', fontWeight: 800, color: '#0f172a' }}>Active Session</span>
            <span style={{ fontSize: '0.7rem', fontWeight: 700, color: '#16a34a', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
              <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#16a34a', display: 'inline-block' }} />
              Live
            </span>
          </div>
          <div style={{ fontSize: '0.75rem', color: '#64748b', marginBottom: '0.25rem' }}>Active Time</div>
          <div style={{ fontSize: '0.875rem', fontWeight: 800, color: '#16a34a', fontFamily: 'monospace', marginBottom: '0.75rem' }}>
            {formatHMS(sessionSeconds)}
          </div>
          <button
            onClick={() => { logout(); navigate('/'); }}
            style={{
              width: '100%', padding: '0.5rem', borderRadius: '10px',
              background: '#ffffff', border: '1.5px solid #e2e8f0',
              color: '#475569', fontWeight: 700, fontSize: '0.8125rem',
              cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.375rem'
            }}
          >
            <LogOut size={14} /> Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
        {/* Top Header */}
        <header style={{
          padding: '1.25rem 2.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center',
          background: '#ffffff', borderBottom: '1px solid #e2e8f0'
        }}>
          {/* Welcome */}
          <div>
            <div style={{ fontSize: '0.8125rem', color: '#64748b', fontWeight: 500 }}>Welcome back,</div>
            <h1 style={{ fontSize: '1.5rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>
              {user?.name || 'Employee'} 
            </h1>
          </div>

          {/* Right: date/time + notifications + profile */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '1.25rem' }}>
            {/* Mark attendance */}
            {attendance && (
              <div style={{ position: 'relative' }}>
                {attendance.marked ? (
                  <div role="status" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', padding: '0.5rem 0.875rem', borderRadius: '12px', background: '#dcfce7', color: '#16a34a', fontSize: '0.8125rem', fontWeight: 800, whiteSpace: 'nowrap' }}>
                    <CheckCircle2 size={16} />
                    Attendance marked{attendance.at ? ' at ' + new Date(attendance.at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true }) : ''}
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={markAttendance}
                    disabled={attendanceBusy}
                    style={{
                      display: 'flex', alignItems: 'center', gap: '0.4rem', padding: '0.55rem 1rem', borderRadius: '12px',
                      border: 'none', background: 'linear-gradient(135deg, #3c50e0 0%, #2938b8 100%)', color: '#ffffff',
                      fontSize: '0.8125rem', fontWeight: 800, whiteSpace: 'nowrap', cursor: attendanceBusy ? 'wait' : 'pointer',
                      boxShadow: '0 4px 12px rgba(60, 80, 224, 0.25)', opacity: attendanceBusy ? 0.7 : 1,
                    }}
                  >
                    <CalendarCheck size={16} />
                    {attendanceBusy ? 'Marking...' : 'Mark My Attendance'}
                  </button>
                )}
                {attendanceMsg && (
                  <div role="alert" style={{ position: 'absolute', top: 'calc(100% + 6px)', right: 0, width: '260px', padding: '0.5rem 0.75rem', borderRadius: '10px', background: '#fee2e2', color: '#b91c1c', fontSize: '0.75rem', fontWeight: 700, zIndex: 50 }}>
                    {attendanceMsg}
                  </div>
                )}
              </div>
            )}

            {/* Date/Time */}
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 600 }}>
                {dayName}, {dateStr}
              </div>
              <div style={{ fontSize: '1.25rem', fontWeight: 800, color: '#0f172a', letterSpacing: '-0.02em' }}>
                {timeStr}
              </div>
            </div>

            {/* Notification Bell */}
            <div ref={notifRef} style={{ position: 'relative' }}>
              <button
                onClick={() => { setNotifOpen(!notifOpen); setProfileOpen(false); }}
                style={{
                  width: '42px', height: '42px', borderRadius: '50%', background: '#ffffff',
                  border: '1px solid #e2e8f0', display: 'flex', alignItems: 'center', justifyContent: 'center',
                  color: '#1e293b', cursor: 'pointer', position: 'relative', boxShadow: '0 2px 8px rgba(0,0,0,0.03)'
                }}
              >
                <Bell size={19} />
                {notifCount > 0 && (
                  <span style={{
                    position: 'absolute', top: '6px', right: '6px', width: '10px', height: '10px',
                    borderRadius: '50%', background: '#2563eb', border: '2px solid white'
                  }} />
                )}
              </button>

              {/* Notification Dropdown */}
              {notifOpen && (
                <div style={{
                  position: 'absolute', top: '52px', right: 0, width: '360px',
                  background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '16px',
                  boxShadow: '0 8px 32px rgba(0,0,0,0.12)', zIndex: 1000, overflow: 'hidden'
                }}>
                  <div style={{ padding: '1rem 1.25rem', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontWeight: 800, color: '#0f172a', fontSize: '0.95rem' }}>Notifications</span>
                    {notifCount > 0 && (
                      <button onClick={markAllRead} style={{ fontSize: '0.75rem', color: '#2563eb', background: 'none', border: 'none', cursor: 'pointer', fontWeight: 700 }}>
                        Mark all read
                      </button>
                    )}
                  </div>
                  <div style={{ maxHeight: '320px', overflowY: 'auto' }}>
                    {notifications.length === 0 ? (
                      <div style={{ padding: '2rem', textAlign: 'center', color: '#64748b', fontSize: '0.875rem' }}>
                        No notifications
                      </div>
                    ) : (
                      notifications.map((n: any) => (
                        <div
                          key={n.id}
                          onClick={() => markRead(n.id)}
                          style={{
                            padding: '0.875rem 1.25rem', borderBottom: '1px solid #f1f5f9',
                            background: n.isRead ? '#ffffff' : '#eff6ff', cursor: 'pointer',
                            transition: 'background 0.15s'
                          }}
                        >
                          <div style={{ fontWeight: n.isRead ? 600 : 800, color: '#0f172a', fontSize: '0.875rem' }}>{n.title}</div>
                          <div style={{ fontSize: '0.8125rem', color: '#64748b', marginTop: '2px' }}>{n.message}</div>
                          <div style={{ fontSize: '0.75rem', color: '#94a3b8', marginTop: '4px' }}>
                            {new Date(n.createdAt).toLocaleString('en-IN')}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                  <div style={{ padding: '0.75rem 1.25rem', borderTop: '1px solid #e2e8f0' }}>
                    <button onClick={() => { navigate('/notifications'); setNotifOpen(false); }} style={{
                      width: '100%', padding: '0.5rem', background: '#f8fafc', border: '1px solid #e2e8f0',
                      borderRadius: '8px', fontSize: '0.8125rem', fontWeight: 700, color: '#475569', cursor: 'pointer'
                    }}>
                      View All Notifications
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Profile Avatar + Dropdown */}
            <div ref={profileRef} style={{ position: 'relative' }}>
              <button
                onClick={() => { setProfileOpen(!profileOpen); setNotifOpen(false); }}
                style={{
                  display: 'flex', alignItems: 'center', gap: '0.5rem',
                  background: 'none', border: 'none', cursor: 'pointer', padding: '4px'
                }}
              >
                <div style={{ position: 'relative' }}>
                  <div style={{
                    width: '42px', height: '42px', borderRadius: '50%',
                    background: 'linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%)',
                    color: 'white', fontWeight: 800, fontSize: '0.9rem',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    boxShadow: '0 4px 12px rgba(37, 99, 235, 0.3)'
                  }}>
                    {initials}
                  </div>
                  <span style={{
                    position: 'absolute', bottom: '0', right: '0',
                    width: '11px', height: '11px', borderRadius: '50%',
                    background: '#16a34a', border: '2px solid white'
                  }} />
                </div>
                <ChevronDown size={14} color="#64748b" style={{ transform: profileOpen ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }} />
              </button>

              {/* Profile Dropdown */}
              {profileOpen && (
                <div style={{
                  position: 'absolute', top: '52px', right: 0, width: '240px',
                  background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '16px',
                  boxShadow: '0 8px 32px rgba(0,0,0,0.12)', zIndex: 1000, overflow: 'hidden'
                }}>
                  {/* User Info */}
                  <div style={{ padding: '1rem 1.25rem', borderBottom: '1px solid #e2e8f0', background: '#f8fafc' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                      <div style={{
                        width: '40px', height: '40px', borderRadius: '50%',
                        background: 'linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%)',
                        color: 'white', fontWeight: 800, fontSize: '0.9rem',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                      }}>
                        {initials}
                      </div>
                      <div>
                        <div style={{ fontWeight: 800, color: '#0f172a', fontSize: '0.9rem' }}>{user?.name}</div>
                        <div style={{ fontSize: '0.75rem', color: '#64748b' }}>Employee</div>
                      </div>
                    </div>
                  </div>

                  {/* Menu Items */}
                  {[
                    { icon: User, label: 'My Profile', path: '/profile' },
                    { icon: Award, label: 'Performance', path: '/my-performance' },
                    { icon: Target, label: 'My Goals', path: '/my-goals' },
                    { icon: Settings, label: 'Settings', path: '/profile' },
                  ].map(item => (
                    <button
                      key={item.label}
                      onClick={() => { navigate(item.path); setProfileOpen(false); }}
                      style={{
                        width: '100%', padding: '0.75rem 1.25rem', background: 'none', border: 'none',
                        display: 'flex', alignItems: 'center', gap: '0.75rem', cursor: 'pointer',
                        fontSize: '0.875rem', color: '#334155', fontWeight: 600, textAlign: 'left',
                        borderBottom: '1px solid #f1f5f9',
                      }}
                      onMouseEnter={e => (e.currentTarget.style.background = '#f8fafc')}
                      onMouseLeave={e => (e.currentTarget.style.background = 'none')}
                    >
                      <item.icon size={16} color="#64748b" />
                      {item.label}
                    </button>
                  ))}

                  <button
                    onClick={() => { logout(); setProfileOpen(false); }}
                    style={{
                      width: '100%', padding: '0.75rem 1.25rem', background: 'none', border: 'none',
                      display: 'flex', alignItems: 'center', gap: '0.75rem', cursor: 'pointer',
                      fontSize: '0.875rem', color: '#dc2626', fontWeight: 700, textAlign: 'left',
                    }}
                    onMouseEnter={e => (e.currentTarget.style.background = '#fef2f2')}
                    onMouseLeave={e => (e.currentTarget.style.background = 'none')}
                  >
                    <LogOut size={16} color="#dc2626" />
                    Sign Out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Page Content */}
        <main style={{ flex: 1, padding: '1.5rem 2.5rem', overflowY: 'auto' }}>
          <Outlet />
        </main>
      </div>
    </div>
  );
}
