import { useState, useEffect } from 'react';
import { api } from '../../lib/api';
import { useAuth } from '../../contexts/AuthContext';

export default function EmployeeScreenshots() {
  const { user } = useAuth();
  const [screenshots, setScreenshots] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      if (!user?.employeeId) return;
      try {
        const res = await api.get(`/screenshots?employeeId=${user.employeeId}`);
        setScreenshots(res.data.screenshots);
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [user]);

  const getImageUrl = (fileUrl: string) => {
    if (!fileUrl) return '';
    if (fileUrl.startsWith('http')) return fileUrl;
    return `http://localhost:3001${fileUrl.startsWith('/') ? '' : '/'}${fileUrl}`;
  };

  if (loading) return <div style={{ color: 'var(--text-muted)' }}>Loading my screenshots...</div>;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">My Recorded Work Snapshots</h1>
          <p className="page-subtitle">Automatic work snapshots captured during your active workday session.</p>
        </div>
      </div>

      <div className="card">
        {screenshots.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-muted)' }}>
            No automatic work snapshots recorded today.
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: '1.5rem' }}>
            {screenshots.map(s => (
              <div key={s.id} style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)', overflow: 'hidden' }}>
                <img
                  src={getImageUrl(s.fileUrl)}
                  alt="Work Snapshot"
                  style={{ width: '100%', height: '160px', objectFit: 'cover' }}
                  onError={(e) => {
                    const target = e.target as HTMLImageElement;
                    target.onerror = null;
                    target.src = 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="300" height="160" viewBox="0 0 300 160"><rect width="300" height="160" fill="%230f172a"/><text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" fill="%2394a3b8" font-family="sans-serif" font-size="14">Work Snapshot</text></svg>';
                  }}
                />
                <div style={{ padding: '0.75rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                    <span>{new Date(s.capturedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                    <span className={`badge ${s.isIdle ? 'badge-warning' : 'badge-success'}`}>
                      {s.isIdle ? 'Idle' : 'Active'}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
