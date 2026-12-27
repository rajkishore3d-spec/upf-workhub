import { useEffect, useState } from 'react';
import { api } from '../../lib/api';
import { ShieldCheck, Search, RefreshCw } from 'lucide-react';

interface AuditLog {
  id: string;
  action: string;
  targetType?: string | null;
  targetId?: string | null;
  userId?: string | null;
  user?: { name: string } | null;
  details?: unknown; // JSON column: string, object or null
  ipAddress?: string | null;
  occurredAt: string;
}

// Render the JSON `details` column safely (never pass an object to React)
const detailsText = (d: unknown): string => {
  if (d == null || d === '') return '';
  if (typeof d === 'string') return d;
  try { return Object.entries(d as Record<string, unknown>).map(([k, v]) => `${k}: ${typeof v === 'object' ? JSON.stringify(v) : String(v)}`).join(', '); }
  catch { return String(d); }
};

export default function OwnerAuditLogs() {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [actionFilter, setActionFilter] = useState('all');
  const [error, setError] = useState('');

  const loadLogs = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/reports/audit-logs');
      setLogs(Array.isArray(res.data?.logs) ? res.data.logs : []);
    } catch (err: any) {
      setLogs([]);
      setError(err?.response?.data?.error || 'Could not load audit logs from the server.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLogs();
  }, []);

  const q = search.toLowerCase();
  const filteredLogs = logs.filter(l => {
    const matchesSearch =
      (l.action || '').toLowerCase().includes(q) ||
      (l.user?.name || '').toLowerCase().includes(q) ||
      detailsText(l.details).toLowerCase().includes(q) ||
      (l.targetType || '').toLowerCase().includes(q);
    const matchesFilter = actionFilter === 'all' || (l.action || '').toLowerCase().includes(actionFilter.toLowerCase());
    return matchesSearch && matchesFilter;
  });

  const getActionBadge = (action: string) => {
    const act = (action || '').toUpperCase();
    if (act.includes('LOGIN') || act.includes('START')) return { bg: '#dcfce7', color: '#16a34a' };
    if (act.includes('SCREENSHOT') || act.includes('CAPTURE')) return { bg: '#eff2fe', color: '#3c50e0' };
    if (act.includes('TASK')) return { bg: '#dbeafe', color: '#2563eb' };
    if (act.includes('INCENTIVE') || act.includes('BONUS')) return { bg: '#f3e8ff', color: '#9333ea' };
    if (act.includes('WARN') || act.includes('REVISE')) return { bg: '#fee2e2', color: '#dc2626' };
    return { bg: '#f1f5f9', color: '#475569' };
  };

  return (
    <div style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
      <div className="page-header" style={{ marginBottom: '1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h1 className="page-title" style={{ fontSize: '1.75rem', fontWeight: 800, color: '#0f172a', letterSpacing: '-0.02em', display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            <ShieldCheck size={28} color="#3c50e0" /> Security &amp; Audit Logs
          </h1>
          <p className="page-subtitle" style={{ color: '#64748b', fontSize: '0.875rem' }}>
            Immutable, append-only security event audit trail preserving all system actions, agent logins, and administrative decisions.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '0.75rem' }}>
          <button
            onClick={loadLogs}
            style={{
              padding: '0.6rem 1rem', background: '#ffffff', border: '1px solid #e2e8f0',
              borderRadius: '12px', fontSize: '0.8125rem', fontWeight: 700, color: '#475569',
              display: 'flex', alignItems: 'center', gap: '0.4rem', cursor: 'pointer',
              boxShadow: '0 1px 2px rgba(0,0,0,0.04)'
            }}
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} /> Refresh
          </button>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div style={{
        display: 'flex', flexWrap: 'wrap', gap: '1rem', alignItems: 'center', justifyContent: 'space-between',
        background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '14px', padding: '0.875rem 1.25rem',
        marginBottom: '1.25rem', boxShadow: '0 1px 3px rgba(0,0,0,0.03)'
      }}>
        <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', flex: 1, minWidth: '260px' }}>
          <div style={{ position: 'relative', width: '100%', maxWidth: '320px' }}>
            <Search size={15} color="#94a3b8" style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)' }} />
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search by action, user, or details..."
              style={{
                width: '100%', padding: '0.55rem 0.85rem 0.55rem 2.25rem',
                background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '10px',
                fontSize: '0.8125rem', outline: 'none'
              }}
            />
          </div>

          <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
            {['all', 'LOGIN', 'WORKDAY', 'SCREENSHOT', 'TASK', 'EMPLOYEE'].map(filterKey => (
              <button
                key={filterKey}
                onClick={() => setActionFilter(filterKey)}
                style={{
                  padding: '0.4rem 0.75rem', borderRadius: '8px', border: 'none',
                  fontSize: '0.75rem', fontWeight: 800, cursor: 'pointer',
                  background: actionFilter === filterKey ? '#3c50e0' : '#f1f5f9',
                  color: actionFilter === filterKey ? '#ffffff' : '#64748b'
                }}
              >
                {filterKey === 'all' ? 'All Events' : filterKey}
              </button>
            ))}
          </div>
        </div>

        <div style={{ fontSize: '0.8125rem', fontWeight: 700, color: '#64748b' }}>
          Total Logged Events: <strong style={{ color: '#3c50e0' }}>{filteredLogs.length}</strong>
        </div>
      </div>

      {/* Logs Table */}
      <div className="card" style={{ padding: 0, background: '#ffffff', borderRadius: '16px', border: '1px solid #e2e8f0', overflow: 'hidden' }}>
        <div className="table-wrap" style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0', textAlign: 'left' }}>
                <th style={{ padding: '0.875rem 1.25rem', fontSize: '0.75rem', fontWeight: 800, color: '#64748b' }}>EVENT ACTION</th>
                <th style={{ padding: '0.875rem 1.25rem', fontSize: '0.75rem', fontWeight: 800, color: '#64748b' }}>PERFORMER</th>
                <th style={{ padding: '0.875rem 1.25rem', fontSize: '0.75rem', fontWeight: 800, color: '#64748b' }}>TARGET TYPE</th>
                <th style={{ padding: '0.875rem 1.25rem', fontSize: '0.75rem', fontWeight: 800, color: '#64748b' }}>TIMESTAMP</th>
                <th style={{ padding: '0.875rem 1.25rem', fontSize: '0.75rem', fontWeight: 800, color: '#64748b' }}>IP ADDRESS</th>
                <th style={{ padding: '0.875rem 1.25rem', fontSize: '0.75rem', fontWeight: 800, color: '#64748b' }}>EVENT DETAILS</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={6} style={{ textAlign: 'center', padding: '2.5rem', color: '#64748b' }}>Loading audit events...</td></tr>
              ) : filteredLogs.length === 0 ? (
                <tr><td colSpan={6} style={{ textAlign: 'center', padding: '2.5rem', color: error ? '#dc2626' : '#64748b' }}>{error || (logs.length === 0 ? 'No audit events recorded yet.' : 'No audit records match your search.')}</td></tr>
              ) : (
                filteredLogs.map(l => {
                  const b = getActionBadge(l.action);
                  return (
                    <tr key={l.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                      <td style={{ padding: '1rem 1.25rem' }}>
                        <span style={{ background: b.bg, color: b.color, padding: '0.25rem 0.6rem', borderRadius: '6px', fontSize: '0.725rem', fontWeight: 800, fontFamily: 'monospace' }}>
                          {l.action}
                        </span>
                      </td>
                      <td style={{ padding: '1rem 1.25rem', fontWeight: 700, color: '#0f172a' }}>
                        {l.user ? l.user.name : 'System Service'}
                      </td>
                      <td style={{ padding: '1rem 1.25rem', color: '#475569', fontWeight: 600, fontSize: '0.8125rem' }}>
                        {l.targetType || 'N/A'}
                      </td>
                      <td style={{ padding: '1rem 1.25rem', fontSize: '0.8125rem', color: '#64748b', whiteSpace: 'nowrap' }}>
                        {isNaN(new Date(l.occurredAt).getTime()) ? 'N/A' : new Date(l.occurredAt).toLocaleString('en-IN', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                      </td>
                      <td style={{ padding: '1rem 1.25rem', fontFamily: 'monospace', fontSize: '0.75rem', color: '#64748b' }}>
                        {l.ipAddress || '127.0.0.1'}
                      </td>
                      <td style={{ padding: '1rem 1.25rem', fontSize: '0.8125rem', color: '#334155', maxWidth: '320px' }}>
                        {detailsText(l.details) || 'N/A'}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
