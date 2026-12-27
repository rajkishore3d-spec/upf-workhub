import { useState, useEffect } from 'react';
import { api } from '../../lib/api';
import { useAuth } from '../../contexts/AuthContext';
import { Award } from 'lucide-react';

interface ScoreBreakdown {
  outputScore: number;
  qualityScore: number;
  onTimeScore: number;
  attendanceScore: number;
  managerRating: number;
}

interface DailyReport {
  dailyScore: number | null;
  tier: string | null;
  scoreBreakdown: ScoreBreakdown | null;
}

interface PerformanceScore {
  id: number;
  periodDate: string;
  outputScore: number;
  qualityScore: number;
  onTimeScore: number;
  attendanceScore: number;
  managerRating: number;
  overallScore: number;
  tier: string;
}

const TIER_COLORS: Record<string, string> = {
  'Excellent': '#2563eb',
  'Good': '#16a34a',
  'Average': '#d97706',
  'Needs Improvement': '#dc2626',
  'Critical': '#7f1d1d',
};

function TierBadge({ tier }: { tier: string }) {
  const color = TIER_COLORS[tier] ?? '#6b7280';
  return (
    <span style={{
      background: `${color}22`,
      color,
      border: `1px solid ${color}55`,
      borderRadius: '9999px',
      padding: '0.15rem 0.75rem',
      fontSize: '0.8rem',
      fontWeight: 700,
    }}>
      {tier}
    </span>
  );
}

export default function EmployeePerformance() {
  const { user } = useAuth();

  const [report, setReport] = useState<DailyReport | null>(null);
  const [history, setHistory] = useState<PerformanceScore[]>([]);
  const [loading, setLoading] = useState(true);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [historyError, setHistoryError] = useState<string | null>(null);

  useEffect(() => {
    api.get('/reports/employee-daily')
      .then(r => setReport(r.data))
      .catch(() => setError('Failed to load daily performance summary.'))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!user?.employeeId) return;
    api.get(`/reports/performance/${user.employeeId}`, { params: { periodType: 'daily' } })
      .then(r => setHistory(r.data.scores ?? []))
      .catch(() => setHistoryError('Failed to load performance history.'))
      .finally(() => setHistoryLoading(false));
  }, [user?.employeeId]);

  const fmt = (v: number | null | undefined) =>
    v != null ? `${Math.round(v)}%` : 'N/A';

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">My Performance Metrics</h1>
          <p className="page-subtitle">Evaluation score computed from output, quality, on-time completion, and attendance.</p>
        </div>
      </div>

      {/* ── Today's Summary ── */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1.5rem', marginBottom: '2rem' }}>
        <div className="card">
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '1.5rem' }}>
            <div style={{ background: 'rgba(99,102,241,0.15)', padding: '1rem', borderRadius: '50%', color: 'var(--accent)' }}>
              <Award size={32} />
            </div>
            <div>
              <div style={{ fontSize: '2rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                {loading ? '…' : fmt(report?.dailyScore)}
              </div>
              <div style={{ fontSize: '0.875rem', color: 'var(--text-secondary)' }}>Daily Overall Evaluation</div>
            </div>
          </div>

          {loading && (
            <div style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>Loading performance summary...</div>
          )}
          {error && (
            <div style={{ color: '#dc2626', fontSize: '0.875rem' }}>{error}</div>
          )}
          {!loading && !error && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', fontSize: '0.875rem' }}>
              {report?.scoreBreakdown && (
                <>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'var(--text-muted)' }}>Output Score:</span>
                    <span style={{ fontWeight: 600 }}>{fmt(report.scoreBreakdown.outputScore)}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'var(--text-muted)' }}>Quality Score:</span>
                    <span style={{ fontWeight: 600 }}>{fmt(report.scoreBreakdown.qualityScore)}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'var(--text-muted)' }}>On-Time Score:</span>
                    <span style={{ fontWeight: 600 }}>{fmt(report.scoreBreakdown.onTimeScore)}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'var(--text-muted)' }}>Attendance Score:</span>
                    <span style={{ fontWeight: 600 }}>{fmt(report.scoreBreakdown.attendanceScore)}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'var(--text-muted)' }}>Manager Rating:</span>
                    <span style={{ fontWeight: 600 }}>{fmt(report.scoreBreakdown.managerRating)}</span>
                  </div>
                </>
              )}
              {!report?.scoreBreakdown && (
                <div style={{ color: 'var(--text-muted)' }}>No breakdown available for today.</div>
              )}
              <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '0.25rem' }}>
                <span style={{ color: 'var(--text-muted)' }}>Performance Tier:</span>
                {report?.tier
                  ? <TierBadge tier={report.tier} />
                  : <span style={{ color: 'var(--text-muted)' }}>-</span>
                }
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ── Performance History ── */}
      <div className="card">
        <h2 style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '1rem' }}>
          Performance History
        </h2>

        {historyLoading && (
          <div style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>Loading history...</div>
        )}
        {historyError && (
          <div style={{ color: '#dc2626', fontSize: '0.875rem' }}>{historyError}</div>
        )}
        {!historyLoading && !historyError && history.length === 0 && (
          <div style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>No performance records found.</div>
        )}
        {!historyLoading && !historyError && history.length > 0 && (
          <div style={{ overflowX: 'auto' }}>
            <table className="table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Output</th>
                  <th>Quality</th>
                  <th>On-Time</th>
                  <th>Attendance</th>
                  <th>Manager</th>
                  <th>Overall</th>
                  <th>Tier</th>
                </tr>
              </thead>
              <tbody>
                {history.map(s => (
                  <tr key={s.id}>
                    <td>{new Date(s.periodDate).toLocaleDateString()}</td>
                    <td>{fmt(s.outputScore)}</td>
                    <td>{fmt(s.qualityScore)}</td>
                    <td>{fmt(s.onTimeScore)}</td>
                    <td>{fmt(s.attendanceScore)}</td>
                    <td>{fmt(s.managerRating)}</td>
                    <td style={{ fontWeight: 700 }}>{fmt(s.overallScore)}</td>
                    <td><TierBadge tier={s.tier} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
