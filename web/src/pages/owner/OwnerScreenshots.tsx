import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../lib/api';
import { X, ExternalLink, Clock, User, Camera } from 'lucide-react';
import CustomDropdown, { type DropdownOption } from '../../components/CustomDropdown';

export default function OwnerScreenshots() {
  const [employees, setEmployees] = useState<any[]>([]);
  const [selectedEmployee, setSelectedEmployee] = useState<string>('all');
  const [screenshots, setScreenshots] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  // Lightbox Modal State
  const [previewScreenshot, setPreviewScreenshot] = useState<any | null>(null);

  // Lock background scroll on lightbox open
  useEffect(() => {
    if (previewScreenshot) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
    }
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [previewScreenshot]);

  const getImageUrl = (fileUrl: string) => {
    if (!fileUrl) return '';
    if (fileUrl.startsWith('http')) return fileUrl;
    return `http://localhost:3001${fileUrl}`;
  };

  const formatISTTime = (dateStr: string) => {
    if (!dateStr) return '';
    const d = new Date(dateStr);
    return d.toLocaleTimeString('en-IN', {
      timeZone: 'Asia/Kolkata',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true,
    }) + ' IST';
  };

  const formatISTDateTime = (dateStr: string) => {
    if (!dateStr) return '';
    const d = new Date(dateStr);
    return d.toLocaleString('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true,
    }) + ' IST';
  };

  useEffect(() => {
    async function load() {
      try {
        const res = await api.get('/employees');
        setEmployees(res.data.employees || []);
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  useEffect(() => {
    let first = true;
    async function loadScreenshots() {
      if (first) setLoading(true);
      try {
        const params = selectedEmployee && selectedEmployee !== 'all' ? { employeeId: selectedEmployee } : {};
        const res = await api.get('/screenshots', { params });
        setScreenshots(res.data.screenshots || []);
        setLoadError('');
      } catch (e: any) {
        console.error(e);
        setLoadError(e?.response?.data?.error || 'Could not load screenshots from the server.');
      } finally {
        first = false;
        setLoading(false);
      }
    }
    loadScreenshots();
    const timer = setInterval(loadScreenshots, 10000); // pick up new/remote captures automatically
    return () => clearInterval(timer);
  }, [selectedEmployee]);

  const employeeOptions: DropdownOption[] = [
    { value: 'all', label: 'All Employees' },
    ...employees.map(e => ({
      value: e.id,
      label: e.user.name,
      badge: e.employeeCode || e.location || 'BLR Office',
    }))
  ];

  return (
    <div style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
      <div className="page-header" style={{ marginBottom: '1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h1 className="page-title" style={{ fontSize: '1.75rem', fontWeight: 800, color: '#0f172a', letterSpacing: '-0.02em' }}>
            Workstation Screenshots &amp; Telemetry
          </h1>
          <p className="page-subtitle" style={{ color: '#64748b', fontSize: '0.875rem' }}>
            Automated 30-minute interval captures and on-demand live application snapshots.
          </p>
        </div>
      </div>

      {/* Filter Bar */}
      <div style={{
        display: 'flex', flexWrap: 'wrap', gap: '1rem', alignItems: 'center', justifyContent: 'space-between',
        background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '16px', padding: '0.875rem 1.25rem',
        marginBottom: '1.5rem', boxShadow: '0 1px 3px rgba(0,0,0,0.03)'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <span style={{ fontSize: '0.8125rem', fontWeight: 800, color: '#334155' }}>Filter Employee:</span>
          <CustomDropdown
            value={selectedEmployee}
            onChange={setSelectedEmployee}
            options={employeeOptions}
            icon={<User size={15} />}
            minWidth="260px"
          />
        </div>

        <div style={{ fontSize: '0.8125rem', fontWeight: 700, color: '#64748b' }}>
          Total Captures: <strong style={{ color: '#3c50e0' }}>{screenshots.length}</strong>
        </div>
      </div>

      {/* Screenshots Grid */}
      {loading ? (
        <div style={{ textAlign: 'center', padding: '4rem', color: '#64748b' }}>
          Loading workstation snapshots...
        </div>
      ) : screenshots.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: '4rem', color: '#64748b', background: '#ffffff', borderRadius: '20px', border: '1px solid #e2e8f0' }}>
          <Camera size={44} color="#94a3b8" style={{ margin: '0 auto 1rem' }} />
          <h3 style={{ fontSize: '1.1rem', fontWeight: 800, color: '#0f172a', margin: '0 0 0.5rem 0' }}>
            No Screenshots Found
          </h3>
          <p style={{ fontSize: '0.875rem', margin: 0 }}>
            {loadError ? loadError : selectedEmployee === 'all' ? 'Telemetry snapshots will appear here as employees run the desktop agent.' : 'No snapshots recorded for this employee yet.'}
          </p>
        </div>
      ) : (
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))',
          gap: '1.25rem',
        }}>
          {screenshots.map(s => (
            <div
              key={s.id}
              onClick={() => setPreviewScreenshot(s)}
              className="card"
              style={{
                padding: 0, overflow: 'hidden', cursor: 'pointer',
                background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '16px',
                transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
                boxShadow: '0 2px 6px rgba(0,0,0,0.03)'
              }}
              onMouseEnter={e => {
                e.currentTarget.style.transform = 'translateY(-3px)';
                e.currentTarget.style.borderColor = '#3c50e0';
                e.currentTarget.style.boxShadow = '0 12px 24px -4px rgba(60, 80, 224, 0.12)';
              }}
              onMouseLeave={e => {
                e.currentTarget.style.transform = 'translateY(0)';
                e.currentTarget.style.borderColor = '#e2e8f0';
                e.currentTarget.style.boxShadow = '0 2px 6px rgba(0,0,0,0.03)';
              }}
            >
              <div style={{ position: 'relative' }}>
                <img
                  src={getImageUrl(s.fileUrl)}
                  alt="Work Snapshot"
                  style={{ width: '100%', height: '175px', objectFit: 'cover', display: 'block' }}
                  onError={(e) => {
                    (e.target as HTMLImageElement).src = 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="400" height="250" viewBox="0 0 400 250"><rect width="400" height="250" fill="%230f172a"/><text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" fill="%2338bdf8" font-family="sans-serif" font-size="16" font-weight="bold">Open Window Snapshot</text></svg>';
                  }}
                />
                <div style={{
                  position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.25)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  opacity: 0, transition: 'opacity 0.15s',
                }}
                onMouseEnter={e => e.currentTarget.style.opacity = '1'}
                onMouseLeave={e => e.currentTarget.style.opacity = '0'}
                >
                  <span style={{
                    padding: '0.4rem 0.8rem', background: '#3c50e0', color: 'white',
                    borderRadius: '8px', fontSize: '0.75rem', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '0.3rem'
                  }}>
                    <ExternalLink size={13} /> Inspect Full Screen
                  </span>
                </div>

                {s.appName && (
                  <div style={{
                    position: 'absolute', top: '8px', left: '8px', right: '8px',
                    background: 'rgba(15,23,42,0.85)', backdropFilter: 'blur(8px)',
                    color: '#38bdf8', padding: '0.2rem 0.5rem', borderRadius: '6px',
                    fontSize: '0.72rem', fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                    border: '1px solid rgba(56,189,248,0.3)'
                  }}>
                    {s.appName}
                  </div>
                )}
              </div>

              <div style={{ padding: '0.875rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.75rem', color: '#64748b', marginBottom: '0.35rem' }}>
                  <span style={{ fontFamily: 'monospace', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                    <Clock size={12} /> {formatISTTime(s.capturedAt)}
                  </span>
                  <span style={{
                    background: s.isIdle ? '#fef3c7' : '#dcfce7',
                    color: s.isIdle ? '#d97706' : '#16a34a',
                    padding: '0.15rem 0.45rem', borderRadius: '5px', fontSize: '0.7rem', fontWeight: 800
                  }}>
                    {s.isIdle ? 'Idle' : 'Active Work'}
                  </span>
                </div>

                {/* Clickable Employee Column -> Navigates to /employees/:id */}
                <div
                  onClick={e => e.stopPropagation()}
                  style={{ fontSize: '0.8125rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.375rem', marginTop: '0.35rem' }}
                >
                  <Link
                    to={`/employees/${s.employeeId}`}
                    style={{ color: '#3c50e0', textDecoration: 'none', display: 'flex', alignItems: 'center', gap: '0.3rem' }}
                    title="Click to view full employee profile"
                  >
                    <User size={13} /> {s.employee?.user?.name || s.employeeId}
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Lightbox Modal */}
      {previewScreenshot && (
        <div
          style={{
            position: 'fixed', inset: 0, zIndex: 99999,
            background: 'rgba(15, 23, 42, 0.85)', backdropFilter: 'blur(12px)',
            display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1.5rem',
            animation: 'fadeIn 0.2s ease-out'
          }}
          onClick={() => setPreviewScreenshot(null)}
        >
          <div
            style={{
              background: '#0f172a', border: '1px solid rgba(255,255,255,0.15)',
              borderRadius: '20px', overflow: 'hidden', maxWidth: '92vw', maxHeight: '92vh',
              display: 'flex', flexDirection: 'column', boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5)',
              position: 'relative'
            }}
            onClick={e => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div style={{
              display: 'flex', justifyContent: 'space-between', alignItems: 'center',
              padding: '1rem 1.5rem', background: '#1e293b', borderBottom: '1px solid rgba(255,255,255,0.1)'
            }}>
              <div>
                <div style={{ color: '#f8fafc', fontWeight: 800, fontSize: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <User size={16} color="#38bdf8" />
                  {previewScreenshot.employee?.user?.name || previewScreenshot.employeeId}
                  <span style={{ fontSize: '0.75rem', color: '#94a3b8', fontWeight: 500 }}>
                    ({previewScreenshot.employee?.employeeCode || 'UPF_EMP'})
                  </span>
                </div>
                <div style={{ color: '#94a3b8', fontSize: '0.75rem', marginTop: '0.2rem' }}>
                  Captured: <strong>{formatISTDateTime(previewScreenshot.capturedAt)}</strong> • App: <strong>{previewScreenshot.appName || 'Active Window'}</strong>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <a
                  href={getImageUrl(previewScreenshot.fileUrl)}
                  target="_blank"
                  rel="noreferrer"
                  style={{
                    padding: '0.45rem 0.85rem', background: '#3c50e0', color: 'white',
                    borderRadius: '8px', fontSize: '0.75rem', fontWeight: 700, textDecoration: 'none',
                    display: 'flex', alignItems: 'center', gap: '0.35rem'
                  }}
                >
                  <ExternalLink size={13} /> Open Raw File
                </a>
                <button
                  onClick={() => setPreviewScreenshot(null)}
                  style={{
                    background: 'rgba(255,255,255,0.1)', border: 'none', borderRadius: '8px',
                    width: '32px', height: '32px', display: 'flex', alignItems: 'center', justifyContent: 'center',
                    color: '#f8fafc', cursor: 'pointer'
                  }}
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            {/* Modal Image Body */}
            <div style={{ padding: '1rem', background: '#020617', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
              <img
                src={getImageUrl(previewScreenshot.fileUrl)}
                alt="Fullscreen Work Snapshot"
                style={{ maxWidth: '100%', maxHeight: '76vh', objectFit: 'contain', borderRadius: '12px', border: '1px solid rgba(255,255,255,0.1)' }}
              />
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
