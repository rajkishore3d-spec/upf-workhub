import { useEffect, useState } from 'react';
import { api } from '../../lib/api';

interface DeviceHealth {
  deviceId: string;
  deviceName: string;
  deviceFingerprint: string;
  agentVersion: string;
  userName: string;
  employeeCode: string;
  isOnline: boolean;
  lastHeartbeatAt: string | null;
  registeredAt: string;
}

function formatDateTime(value: string | null): string {
  if (!value) return 'Never';
  const d = new Date(value);
  if (isNaN(d.getTime())) return 'Never';
  return d.toLocaleString();
}

export default function OwnerDeviceHealth() {
  const [devices, setDevices] = useState<DeviceHealth[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api.get('/owner/device-health')
      .then((r: any) => setDevices(r.data.health))
      .catch(() => setError('Failed to load device health data'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
      <div className="page-header" style={{ marginBottom: '1.5rem' }}>
        <h1 className="page-title" style={{ fontSize: '1.75rem', fontWeight: 800, color: '#0f172a' }}>Device Hardware Telemetry &amp; Health</h1>
        <p className="page-subtitle" style={{ color: '#64748b', fontSize: '0.875rem' }}>Agent version, online status, and last heartbeat across registered workstation hardware.</p>
      </div>

      {loading && (
        <div style={{ padding: '2rem', textAlign: 'center', color: '#64748b' }}>Loading...</div>
      )}

      {error && (
        <div style={{ padding: '1rem', color: '#dc2626', background: '#fef2f2', borderRadius: '8px', marginBottom: '1rem' }}>{error}</div>
      )}

      {!loading && !error && (
        <div className="card" style={{ padding: 0, background: '#ffffff', borderRadius: '16px', border: '1px solid #e2e8f0', overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0', textAlign: 'left' }}>
                <th style={{ padding: '0.875rem 1.25rem', fontSize: '0.75rem', fontWeight: 800, color: '#64748b' }}>EMPLOYEE</th>
                <th style={{ padding: '0.875rem 1.25rem', fontSize: '0.75rem', fontWeight: 800, color: '#64748b' }}>DEVICE FINGERPRINT</th>
                <th style={{ padding: '0.875rem 1.25rem', fontSize: '0.75rem', fontWeight: 800, color: '#64748b' }}>AGENT VERSION</th>
                <th style={{ padding: '0.875rem 1.25rem', fontSize: '0.75rem', fontWeight: 800, color: '#64748b' }}>STATUS</th>
                <th style={{ padding: '0.875rem 1.25rem', fontSize: '0.75rem', fontWeight: 800, color: '#64748b' }}>LAST HEARTBEAT</th>
                <th style={{ padding: '0.875rem 1.25rem', fontSize: '0.75rem', fontWeight: 800, color: '#64748b' }}>REGISTERED AT</th>
              </tr>
            </thead>
            <tbody>
              {devices.map(d => (
                <tr key={d.deviceId} style={{ borderBottom: '1px solid #f1f5f9' }}>
                  <td style={{ padding: '1rem 1.25rem' }}>
                    <div style={{ fontWeight: 800, color: '#0f172a' }}>{d.userName}</div>
                    <div style={{ fontSize: '0.75rem', color: '#64748b', fontFamily: 'monospace' }}>{d.employeeCode}</div>
                  </td>
                  <td style={{ padding: '1rem 1.25rem', fontFamily: 'monospace', fontWeight: 700, color: '#2563eb' }}>{d.deviceFingerprint}</td>
                  <td style={{ padding: '1rem 1.25rem', fontFamily: 'monospace', fontWeight: 700, color: '#16a34a' }}>{d.agentVersion}</td>
                  <td style={{ padding: '1rem 1.25rem' }}>
                    <span style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.375rem',
                      padding: '0.25rem 0.625rem',
                      borderRadius: '9999px',
                      fontSize: '0.75rem',
                      fontWeight: 700,
                      background: d.isOnline ? '#dcfce7' : '#f1f5f9',
                      color: d.isOnline ? '#16a34a' : '#64748b',
                    }}>
                      <span style={{
                        width: '6px',
                        height: '6px',
                        borderRadius: '50%',
                        background: d.isOnline ? '#16a34a' : '#94a3b8',
                        display: 'inline-block',
                      }} />
                      {d.isOnline ? 'Online' : 'Offline'}
                    </span>
                  </td>
                  <td style={{ padding: '1rem 1.25rem', fontSize: '0.8125rem', color: '#334155', fontWeight: 600, whiteSpace: 'nowrap' }}>{formatDateTime(d.lastHeartbeatAt)}</td>
                  <td style={{ padding: '1rem 1.25rem', fontSize: '0.8125rem', color: '#64748b', whiteSpace: 'nowrap' }}>{formatDateTime(d.registeredAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

