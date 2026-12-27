import { useState, useEffect } from 'react';
import { api } from '../../lib/api';

interface IncentiveRecommendation {
  employeeId: string;
  name: string;
  employeeCode: string;
  averageScore: number;
  tier: string;
  scorePeriods: number;
  existingDecision: string | null;
  recordId: string | null;
  systemRecommendation: string;
}

export default function OwnerIncentives() {
  const [recommendations, setRecommendations] = useState<IncentiveRecommendation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deciding, setDeciding] = useState<string | null>(null);

  const fetchRecommendations = () => {
    setLoading(true);
    api.get('/reports/incentives')
      .then(r => setRecommendations(r.data.recommendations || []))
      .catch(() => setError('Failed to load incentive recommendations'))
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetchRecommendations(); }, []);

  const handleDecide = async (rec: IncentiveRecommendation, decision: string) => {
    setDeciding(rec.employeeId);
    try {
      await api.post(`/reports/incentives/${rec.employeeId}/decide`, {
        decision,
        performanceScore: rec.averageScore,
        tier: rec.tier,
      });
      fetchRecommendations();
    } catch {
      alert('Failed to save decision.');
    } finally {
      setDeciding(null);
    }
  };

  const qualified = recommendations.filter(r => r.averageScore >= 80);
  const pending = recommendations.filter(r => !r.existingDecision);

  return (
    <div style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
      <div className="page-header" style={{ marginBottom: '1.5rem' }}>
        <h1 className="page-title" style={{ fontSize: '1.75rem', fontWeight: 800, color: '#0f172a' }}>Incentive Recommendations & Bonus Payouts</h1>
        <p className="page-subtitle" style={{ color: '#64748b', fontSize: '0.875rem' }}>Performance-based incentive recommendations. Review and approve compensation decisions.</p>
      </div>

      {loading ? (
        <div style={{ textAlign: 'center', color: '#64748b', padding: '3rem' }}>Loading incentive data...</div>
      ) : error ? (
        <div style={{ textAlign: 'center', color: '#dc2626', padding: '3rem' }}>{error}</div>
      ) : (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '1.25rem', marginBottom: '1.5rem' }}>
            <div style={{ background: '#ffffff', borderRadius: '16px', padding: '1.25rem', border: '1px solid #e2e8f0' }}>
              <div style={{ fontSize: '0.75rem', fontWeight: 800, color: '#64748b' }}>QUALIFIED EMPLOYEES</div>
              <div style={{ fontSize: '1.75rem', fontWeight: 800, color: '#2563eb', marginTop: '0.25rem' }}>{qualified.length} Employees</div>
            </div>
            <div style={{ background: '#ffffff', borderRadius: '16px', padding: '1.25rem', border: '1px solid #e2e8f0' }}>
              <div style={{ fontSize: '0.75rem', fontWeight: 800, color: '#64748b' }}>PENDING REVIEW</div>
              <div style={{ fontSize: '1.75rem', fontWeight: 800, color: '#d97706', marginTop: '0.25rem' }}>{pending.length} Pending</div>
            </div>
            <div style={{ background: '#ffffff', borderRadius: '16px', padding: '1.25rem', border: '1px solid #e2e8f0' }}>
              <div style={{ fontSize: '0.75rem', fontWeight: 800, color: '#64748b' }}>APPROVED THIS MONTH</div>
              <div style={{ fontSize: '1.75rem', fontWeight: 800, color: '#16a34a', marginTop: '0.25rem' }}>
                {recommendations.filter(r => r.existingDecision === 'approved').length}
              </div>
            </div>
          </div>

          {recommendations.length === 0 ? (
            <div style={{ textAlign: 'center', color: '#64748b', padding: '3rem', background: '#ffffff', borderRadius: '16px', border: '1px solid #e2e8f0' }}>
              No performance data available yet. Performance scores are calculated after employee workdays end.
            </div>
          ) : (
            <div className="card" style={{ padding: 0, background: '#ffffff', borderRadius: '16px', border: '1px solid #e2e8f0', overflow: 'hidden' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0', textAlign: 'left' }}>
                    <th style={{ padding: '0.875rem 1.25rem', fontSize: '0.75rem', fontWeight: 800, color: '#64748b' }}>EMPLOYEE</th>
                    <th style={{ padding: '0.875rem 1.25rem', fontSize: '0.75rem', fontWeight: 800, color: '#64748b' }}>AVG. SCORE</th>
                    <th style={{ padding: '0.875rem 1.25rem', fontSize: '0.75rem', fontWeight: 800, color: '#64748b' }}>TIER</th>
                    <th style={{ padding: '0.875rem 1.25rem', fontSize: '0.75rem', fontWeight: 800, color: '#64748b' }}>RECOMMENDATION</th>
                    <th style={{ padding: '0.875rem 1.25rem', fontSize: '0.75rem', fontWeight: 800, color: '#64748b', textAlign: 'right' }}>ACTION</th>
                  </tr>
                </thead>
                <tbody>
                  {recommendations.map(r => {
                    const tierColor = r.tier === 'Excellent' ? '#2563eb' : r.tier === 'Good' ? '#16a34a' : r.tier === 'Average' ? '#d97706' : '#dc2626';
                    return (
                      <tr key={r.employeeId} style={{ borderBottom: '1px solid #f1f5f9' }}>
                        <td style={{ padding: '1rem 1.25rem' }}>
                          <div style={{ fontWeight: 800, color: '#0f172a' }}>{r.name}</div>
                          <div style={{ fontSize: '0.75rem', color: '#64748b', fontFamily: 'monospace' }}>{r.employeeCode}</div>
                        </td>
                        <td style={{ padding: '1rem 1.25rem', fontWeight: 800, color: '#2563eb', fontSize: '1rem' }}>
                          {r.averageScore}%
                          <div style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 400 }}>{r.scorePeriods} day(s) data</div>
                        </td>
                        <td style={{ padding: '1rem 1.25rem' }}>
                          <span style={{ background: tierColor + '15', color: tierColor, padding: '0.25rem 0.625rem', borderRadius: '8px', fontSize: '0.75rem', fontWeight: 800 }}>
                            {r.tier}
                          </span>
                        </td>
                        <td style={{ padding: '1rem 1.25rem', fontSize: '0.8125rem', color: '#334155', maxWidth: '300px' }}>{r.systemRecommendation}</td>
                        <td style={{ padding: '1rem 1.25rem', textAlign: 'right' }}>
                          {r.existingDecision ? (
                            <span style={{
                              background: r.existingDecision === 'approved' ? '#dcfce7' : '#fef3c7',
                              color: r.existingDecision === 'approved' ? '#16a34a' : '#d97706',
                              padding: '0.35rem 0.75rem', borderRadius: '8px', fontSize: '0.75rem', fontWeight: 800
                            }}>
                              {r.existingDecision === 'approved' ? 'Approved' : r.existingDecision}
                            </span>
                          ) : (
                            <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
                              <button
                                onClick={() => handleDecide(r, 'approved')}
                                disabled={deciding === r.employeeId}
                                style={{
                                  background: 'linear-gradient(135deg, #16a34a 0%, #15803d 100%)',
                                  color: 'white', border: 'none', borderRadius: '8px', padding: '0.45rem 0.875rem',
                                  fontSize: '0.75rem', fontWeight: 800, cursor: 'pointer', boxShadow: '0 2px 6px rgba(22, 163, 74, 0.2)',
                                  opacity: deciding === r.employeeId ? 0.6 : 1
                                }}
                              >
                                Approve
                              </button>
                              <button
                                onClick={() => handleDecide(r, 'review_later')}
                                disabled={deciding === r.employeeId}
                                style={{
                                  background: '#f1f5f9', color: '#475569', border: '1px solid #e2e8f0', borderRadius: '8px',
                                  padding: '0.45rem 0.875rem', fontSize: '0.75rem', fontWeight: 700, cursor: 'pointer',
                                  opacity: deciding === r.employeeId ? 0.6 : 1
                                }}
                              >
                                Review Later
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
}
