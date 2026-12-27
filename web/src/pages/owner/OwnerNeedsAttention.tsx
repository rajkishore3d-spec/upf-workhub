import { useEffect } from 'react';
import { AlertTriangle } from 'lucide-react';
import { useAttention, refreshAttention, resolveAlert, resolveAllAlerts } from '../../lib/attention';

// ── API response types ──────────────────────────────────────────────────────

// ── Component ───────────────────────────────────────────────────────────────

export default function OwnerNeedsAttention() {
  const { alerts, resolved, loading, error, openCount } = useAttention();

  useEffect(() => { refreshAttention(); }, []);

  const handleResolve = resolveAlert;
  const handleResolveAll = resolveAllAlerts;

  return (
    <div style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
      <div className="page-header" style={{ marginBottom: '1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
        <div style={{ minWidth: 0 }}>
          <h1 className="page-title" style={{ fontSize: '1.75rem', fontWeight: 800, color: '#0f172a' }}>
            Needs Attention: Operational Alerts ({loading ? '…' : openCount})
          </h1>
          <p className="page-subtitle" style={{ color: '#64748b', fontSize: '0.875rem' }}>
            Critical workforce exceptions, unexcused inactivity alerts, and overdue task notifications.
          </p>
        </div>
        {!loading && !error && (
          <button
            type="button"
            onClick={handleResolveAll}
            disabled={openCount === 0}
            style={{
              background: openCount === 0 ? '#e2e8f0' : '#16a34a',
              color: openCount === 0 ? '#94a3b8' : 'white',
              border: 'none', borderRadius: '12px', padding: '0.65rem 1.25rem',
              fontSize: '0.875rem', fontWeight: 800,
              cursor: openCount === 0 ? 'not-allowed' : 'pointer',
              transition: 'transform 160ms cubic-bezier(0.23,1,0.32,1)',
            }}
          >
            {openCount === 0 ? 'All Resolved' : `Resolve All (${openCount})`}
          </button>
        )}
      </div>

      {loading && (
        <p style={{ color: '#64748b', fontSize: '0.875rem' }}>Loading…</p>
      )}

      {error && (
        <p style={{ color: '#dc2626', fontSize: '0.875rem' }}>{error}</p>
      )}

      {!loading && !error && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {alerts.map((a) => {
            const isDone = resolved.includes(a.id);
            return (
              <div
                key={a.id}
                style={{
                  background: isDone ? '#f8fafc' : '#ffffff',
                  border: isDone ? '1px solid #e2e8f0' : '1.5px solid #fecaca',
                  borderRadius: '16px',
                  padding: '1.25rem',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
                  <div
                    style={{
                      width: '44px',
                      height: '44px',
                      borderRadius: '12px',
                      background: a.severity === 'CRITICAL' ? '#fee2e2' : '#fef3c7',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <AlertTriangle
                      size={22}
                      color={a.severity === 'CRITICAL' ? '#dc2626' : '#d97706'}
                    />
                  </div>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <span style={{ fontSize: '1rem', fontWeight: 800, color: '#0f172a' }}>
                        {a.type}
                      </span>
                      <span
                        style={{
                          background: a.severity === 'CRITICAL' ? '#dc2626' : '#d97706',
                          color: 'white',
                          fontSize: '0.65rem',
                          fontWeight: 800,
                          padding: '0.15rem 0.5rem',
                          borderRadius: '6px',
                        }}
                      >
                        {a.severity}
                      </span>
                    </div>
                    <div style={{ fontSize: '0.8125rem', color: '#475569', marginTop: '2px' }}>
                      Employee: <strong>{a.emp}</strong> ({a.code}) • {a.detail}
                    </div>
                    <div style={{ fontSize: '0.75rem', color: '#94a3b8', marginTop: '4px' }}>
                      {a.time}
                    </div>
                  </div>
                </div>

                <div>
                  {isDone ? (
                    <span style={{ color: '#16a34a', fontWeight: 800, fontSize: '0.8125rem', whiteSpace: 'nowrap' }}>
                      Alert Resolved
                    </span>
                  ) : (
                    <button
                      onClick={() => handleResolve(a.id)}
                      style={{
                        background: '#2563eb',
                        color: 'white',
                        border: 'none',
                        borderRadius: '10px',
                        padding: '0.55rem 1rem',
                        fontSize: '0.8125rem',
                        fontWeight: 800,
                        cursor: 'pointer',
                      }}
                    >
                      Resolve Alert
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
