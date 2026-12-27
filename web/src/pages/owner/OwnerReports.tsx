import { useState, useEffect } from 'react';
import { api } from '../../lib/api';
import { Download } from 'lucide-react';

export default function OwnerReports() {
  const [report, setReport] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const res = await api.get('/reports/owner-daily');
        setReport(res.data);
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Daily Operations Report</h1>
          <p className="page-subtitle">Summary report of active hours, task completion, and workforce metrics for {report?.date || 'Today'}.</p>
        </div>
        <button className="btn btn-ghost" onClick={() => window.print()}>
          <Download size={16} /> Export / Print Report
        </button>
      </div>

      {loading ? (
        <div style={{ color: 'var(--text-muted)' }}>Generating report...</div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1.5rem' }}>
          <div className="card">
            <h3 style={{ fontSize: '1rem', fontWeight: 700, marginBottom: '1rem' }}>Workforce Summary</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', fontSize: '0.875rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--text-muted)' }}>Total Employees:</span>
                <span style={{ fontWeight: 600 }}>{report.totalEmployees}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--text-muted)' }}>Present Today:</span>
                <span style={{ fontWeight: 600 }}>{report.present}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--text-muted)' }}>Completed Workdays:</span>
                <span style={{ fontWeight: 600 }}>{report.completedWorkdays}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--text-muted)' }}>Total Active Work Hours:</span>
                <span style={{ fontWeight: 600, color: 'var(--accent-light)' }}>{report.totalActiveHours}h</span>
              </div>
            </div>
          </div>

          <div className="card">
            <h3 style={{ fontSize: '1rem', fontWeight: 700, marginBottom: '1rem' }}>Task Operations</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', fontSize: '0.875rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--text-muted)' }}>Tasks Assigned Today:</span>
                <span style={{ fontWeight: 600 }}>{report.tasksAssigned}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--text-muted)' }}>Tasks Completed:</span>
                <span style={{ fontWeight: 600, color: 'var(--success)' }}>{report.tasksCompleted}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--text-muted)' }}>Pending Manager Review:</span>
                <span style={{ fontWeight: 600, color: 'var(--warning)' }}>{report.tasksPendingReview}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--text-muted)' }}>Overdue Tasks:</span>
                <span style={{ fontWeight: 600, color: 'var(--danger)' }}>{report.tasksOverdue}</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
