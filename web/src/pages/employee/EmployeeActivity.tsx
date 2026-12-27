import { useState, useEffect } from 'react';
import { api } from '../../lib/api';
import { Activity as ActivityIcon } from 'lucide-react';

interface EmployeeDailyReport {
  activeHours?: number;
  idleHours?: number;
  workSessionHours?: number;
}

export default function EmployeeActivity() {
  const [report, setReport] = useState<EmployeeDailyReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      try {
        const res = await api.get('/reports/employee-daily');
        setReport(res.data);
      } catch (e) {
        console.error(e);
        setError('Failed to load activity data');
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  if (loading) return <div style={{ color: 'var(--text-muted)' }}>Loading activity log...</div>;
  if (error) return <div style={{ color: 'var(--danger, #ef4444)' }}>{error}</div>;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">My Workday Activity Log</h1>
          <p className="page-subtitle">Summary of active vs idle time recorded during your logged-in session.</p>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1.5rem' }}>
        <div className="card">
          <h3 style={{ fontSize: '1rem', fontWeight: 700, marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <ActivityIcon size={18} color="var(--accent-light)" /> Session Breakdown
          </h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', fontSize: '0.875rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--text-muted)' }}>Total Session Duration:</span>
              <span style={{ fontWeight: 600 }}>{report?.workSessionHours ? `${Math.round(report.workSessionHours * 10) / 10}h` : 'N/A'}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--text-muted)' }}>Active Work Time:</span>
              <span style={{ fontWeight: 600, color: 'var(--success)' }}>{report?.activeHours ? `${Math.round(report.activeHours * 10) / 10}h` : '0h'}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--text-muted)' }}>Idle Time:</span>
              <span style={{ fontWeight: 600, color: 'var(--warning)' }}>{report?.idleHours ? `${Math.round(report.idleHours * 10) / 10}h` : '0h'}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
