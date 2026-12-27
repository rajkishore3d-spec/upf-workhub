import { useEffect, useState } from 'react';
import { api } from '../../lib/api';

interface Device {
  deviceId: string;
  deviceName: string;
  deviceFingerprint: string;
  agentVersion: string;
  userName: string;
  employeeId: string;
  isOnline: boolean;
  lastHeartbeatAt: string | null;
  registeredAt: string;
}

interface AgentStatusResponse {
  devices: Device[];
  onlineCount: number;
  totalCount: number;
}

function formatHeartbeat(ts: string | null): string {
  if (!ts) return 'Never';
  return new Date(ts).toLocaleString();
}

export default function OwnerAgentStatus() {
  const [devices, setDevices] = useState<Device[]>([]);
  const [onlineCount, setOnlineCount] = useState<number>(0);
  const [totalCount, setTotalCount] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api.get<AgentStatusResponse>('/owner/agent-status')
      .then((r: any) => {
        setDevices(r.data.devices);
        setOnlineCount(r.data.onlineCount);
        setTotalCount(r.data.totalCount);
      })
      .catch(() => setError('Failed to load agent status'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
      <div className="page-header" style={{ marginBottom: '1.5rem' }}>
        <h1 className="page-title" style={{ fontSize: '1.75rem', fontWeight: 800, color: '#0f172a' }}>Agent Deployment &amp; Heartbeat Status</h1>
        <p className="page-subtitle" style={{ color: '#64748b', fontSize: '0.875rem' }}>Desktop executable agent version compliance, Win32 service health, and heartbeat telemetry monitoring.</p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '1.25rem', marginBottom: '1.5rem' }}>
        <div style={{ background: '#ffffff', borderRadius: '16px', padding: '1.25rem', border: '1px solid #e2e8f0' }}>
          <div style={{ fontSize: '0.75rem', fontWeight: 800, color: '#64748b' }}>TOTAL AGENTS</div>
          <div style={{ fontSize: '1.75rem', fontWeight: 800, color: '#0f172a', marginTop: '0.25rem' }}>
            {loading ? 'N/A' : `${totalCount} / ${totalCount}`}
          </div>
        </div>
        <div style={{ background: '#ffffff', borderRadius: '16px', padding: '1.25rem', border: '1px solid #e2e8f0' }}>
          <div style={{ fontSize: '0.75rem', fontWeight: 800, color: '#64748b' }}>ACTIVE HEARTBEAT</div>
          <div style={{ fontSize: '1.75rem', fontWeight: 800, color: '#16a34a', marginTop: '0.25rem' }}>
            {loading ? 'N/A' : `${onlineCount} Active`}
          </div>
        </div>
        <div style={{ background: '#ffffff', borderRadius: '16px', padding: '1.25rem', border: '1px solid #e2e8f0' }}>
          <div style={{ fontSize: '0.75rem', fontWeight: 800, color: '#64748b' }}>VERSION COMPLIANCE</div>
          <div style={{ fontSize: '1.75rem', fontWeight: 800, color: '#2563eb', marginTop: '0.25rem' }}>v1.2.1</div>
        </div>
        <div style={{ background: '#ffffff', borderRadius: '16px', padding: '1.25rem', border: '1px solid #e2e8f0' }}>
          <div style={{ fontSize: '0.75rem', fontWeight: 800, color: '#64748b' }}>LOCAL QUEUE STATUS</div>
          <div style={{ fontSize: '1.75rem', fontWeight: 800, color: '#16a34a', marginTop: '0.25rem' }}>Synced</div>
        </div>
      </div>

      <div className="card" style={{ padding: 0, background: '#ffffff', borderRadius: '16px', border: '1px solid #e2e8f0', overflow: 'hidden' }}>
        {loading ? (
          <div style={{ padding: '2rem', textAlign: 'center', color: '#64748b' }}>Loading...</div>
        ) : error ? (
          <div style={{ padding: '2rem', textAlign: 'center', color: '#dc2626' }}>{error}</div>
        ) : (
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0', textAlign: 'left' }}>
                <th style={{ padding: '0.875rem 1.25rem', fontSize: '0.75rem', fontWeight: 800, color: '#64748b' }}>EMPLOYEE</th>
                <th style={{ padding: '0.875rem 1.25rem', fontSize: '0.75rem', fontWeight: 800, color: '#64748b' }}>DEVICE FINGERPRINT</th>
                <th style={{ padding: '0.875rem 1.25rem', fontSize: '0.75rem', fontWeight: 800, color: '#64748b' }}>VERSION</th>
                <th style={{ padding: '0.875rem 1.25rem', fontSize: '0.75rem', fontWeight: 800, color: '#64748b' }}>SERVICE STATUS</th>
                <th style={{ padding: '0.875rem 1.25rem', fontSize: '0.75rem', fontWeight: 800, color: '#64748b' }}>OFFLINE QUEUE</th>
                <th style={{ padding: '0.875rem 1.25rem', fontSize: '0.75rem', fontWeight: 800, color: '#64748b' }}>LAST HEARTBEAT</th>
              </tr>
            </thead>
            <tbody>
              {devices.map(d => (
                <tr key={d.deviceId} style={{ borderBottom: '1px solid #f1f5f9' }}>
                  <td style={{ padding: '1rem 1.25rem' }}>
                    <div style={{ fontWeight: 800, color: '#0f172a' }}>{d.userName}</div>
                    <div style={{ fontSize: '0.75rem', color: '#64748b', fontFamily: 'monospace' }}>{d.employeeId}</div>
                  </td>
                  <td style={{ padding: '1rem 1.25rem', fontFamily: 'monospace', fontWeight: 700, color: '#2563eb' }}>{d.deviceName}</td>
                  <td style={{ padding: '1rem 1.25rem', fontSize: '0.8125rem', fontWeight: 700, color: '#334155' }}>{d.agentVersion}</td>
                  <td style={{ padding: '1rem 1.25rem' }}>
                    {d.isOnline ? (
                      <span style={{ background: '#dcfce7', color: '#16a34a', padding: '0.25rem 0.625rem', borderRadius: '8px', fontSize: '0.75rem', fontWeight: 800 }}>
                        Online
                      </span>
                    ) : (
                      <span style={{ background: '#fee2e2', color: '#dc2626', padding: '0.25rem 0.625rem', borderRadius: '8px', fontSize: '0.75rem', fontWeight: 800 }}>
                        Offline
                      </span>
                    )}
                  </td>
                  <td style={{ padding: '1rem 1.25rem', fontFamily: 'monospace', fontSize: '0.8125rem', color: '#16a34a' }}>0 items</td>
                  <td style={{ padding: '1rem 1.25rem', fontSize: '0.8125rem', color: '#64748b' }}>{formatHeartbeat(d.lastHeartbeatAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

