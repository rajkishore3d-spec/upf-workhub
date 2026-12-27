import { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { api } from '../../lib/api';
import { useSSE } from '../../hooks/useSSE';
import { Bell, CheckSquare, AlertCircle, Check } from 'lucide-react';

export default function EmployeeNotifications() {
  useAuth();
  const [notifications, setNotifications] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchNotifs = () => {
    api.get('/reports/notifications')
      .then((r: any) => setNotifications(r.data.notifications || []))
      .catch(() => setError('Failed to load notifications'))
      .finally(() => setLoading(false));
  };

  useSSE({
    notification_created: () => { fetchNotifs(); },
  });

  useEffect(() => { fetchNotifs(); }, []);

  const markRead = async (id: string) => {
    await api.patch(`/reports/notifications/${id}/read`).catch(() => {});
    fetchNotifs();
  };

  const markAllRead = async () => {
    await Promise.all(
      notifications.filter(n => !n.isRead).map(n => api.patch(`/reports/notifications/${n.id}/read`).catch(() => {}))
    );
    fetchNotifs();
  };

  const typeIcon = (type: string) => {
    if (type.includes('task')) return <CheckSquare size={18} color="#2563eb" />;
    if (type.includes('alert') || type.includes('idle')) return <AlertCircle size={18} color="#d97706" />;
    return <Bell size={18} color="#64748b" />;
  };

  const typeColor = (type: string) => {
    if (type === 'task_approved') return '#dcfce7';
    if (type === 'task_revision_required') return '#fef3c7';
    if (type === 'task_assigned') return '#dbeafe';
    if (type === 'task_submitted') return '#eff6ff';
    return '#f8fafc';
  };

  const unread = notifications.filter(n => !n.isRead).length;

  return (
    <div style={{ fontFamily: "'Plus Jakarta Sans', sans-serif", maxWidth: '720px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.75rem' }}>
        <div>
          <h1 style={{ fontSize: '1.75rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>Notifications</h1>
          <p style={{ color: '#64748b', fontSize: '0.875rem', marginTop: '4px' }}>
            {unread > 0 ? `${unread} unread notification${unread > 1 ? 's' : ''}` : 'All caught up!'}
          </p>
        </div>
        {unread > 0 && (
          <button
            onClick={markAllRead}
            style={{
              background: '#eff6ff', border: '1px solid #dbeafe', borderRadius: '10px',
              padding: '0.5rem 1rem', fontSize: '0.8125rem', fontWeight: 700, color: '#2563eb',
              cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.5rem'
            }}
          >
            <Check size={15} /> Mark All Read
          </button>
        )}
      </div>

      {loading ? (
        <div style={{ textAlign: 'center', color: '#64748b', padding: '3rem' }}>Loading notifications...</div>
      ) : error ? (
        <div style={{ textAlign: 'center', color: '#dc2626', padding: '3rem' }}>{error}</div>
      ) : notifications.length === 0 ? (
        <div style={{
          background: '#ffffff', borderRadius: '16px', border: '1px solid #e2e8f0',
          padding: '3rem', textAlign: 'center'
        }}>
          <Bell size={40} color="#cbd5e1" style={{ marginBottom: '1rem' }} />
          <div style={{ fontWeight: 700, color: '#0f172a', fontSize: '1rem' }}>No notifications yet</div>
          <div style={{ color: '#64748b', fontSize: '0.875rem', marginTop: '4px' }}>
            You'll receive notifications for task assignments, approvals, and alerts here.
          </div>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          {notifications.map((n: any) => (
            <div
              key={n.id}
              onClick={() => !n.isRead && markRead(n.id)}
              style={{
                background: n.isRead ? '#ffffff' : typeColor(n.type),
                borderRadius: '14px',
                border: `1px solid ${n.isRead ? '#e2e8f0' : '#dbeafe'}`,
                padding: '1rem 1.25rem',
                cursor: n.isRead ? 'default' : 'pointer',
                display: 'flex', alignItems: 'flex-start', gap: '1rem',
                transition: 'all 0.15s ease',
                boxShadow: n.isRead ? 'none' : '0 2px 8px rgba(37,99,235,0.06)'
              }}
            >
              <div style={{
                width: '36px', height: '36px', borderRadius: '10px', background: '#ffffff',
                display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
                border: '1px solid #e2e8f0'
              }}>
                {typeIcon(n.type)}
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.5rem' }}>
                  <div style={{ fontWeight: n.isRead ? 600 : 800, color: '#0f172a', fontSize: '0.9rem' }}>
                    {n.title}
                    {!n.isRead && (
                      <span style={{
                        marginLeft: '0.5rem', width: '8px', height: '8px', borderRadius: '50%',
                        background: '#2563eb', display: 'inline-block', verticalAlign: 'middle'
                      }} />
                    )}
                  </div>
                  <div style={{ fontSize: '0.75rem', color: '#94a3b8', flexShrink: 0 }}>
                    {new Date(n.createdAt).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
                  </div>
                </div>
                <div style={{ fontSize: '0.8125rem', color: '#475569', marginTop: '3px' }}>{n.message}</div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

