import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../../lib/api';
import { Award, Search } from 'lucide-react';
import CustomDropdown, { type DropdownOption } from '../../components/CustomDropdown';

export default function OwnerPerformance() {
  const navigate = useNavigate();
  const [employees, setEmployees] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [tierFilter, setTierFilter] = useState('all');

  useEffect(() => {
    async function load() {
      setLoading(true);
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

  // Compute dynamic performance metrics for each employee based on completed vs incomplete tasks
  const evaluatedEmployees = employees.map(emp => {
    const tasks = emp.tasks || [];
    const completedTasks = tasks.filter((t: any) => t.status === 'approved' || t.status === 'completed').length;
    const pendingTasks = tasks.filter((t: any) => t.status === 'pending' || t.status === 'in_progress').length;
    const revisionTasks = tasks.filter((t: any) => t.status === 'revision_required').length;
    const totalTasks = tasks.length;

    const workSessions = emp.workSessions || [];
    const totalActive = workSessions.reduce((sum: number, s: any) => sum + (s.activeSeconds || 0), 0);
    const totalIdle = workSessions.reduce((sum: number, s: any) => sum + (s.idleSeconds || 0), 0);
    const totalSession = totalActive + totalIdle;
    const activeRatio = totalSession > 0 ? totalActive / totalSession : 0.85;

    // Calculation formula based on user requirement:
    // Avg score is determined by completed tasks vs incompleted tasks + active time ratio
    let taskCompletionScore = totalTasks > 0 ? (completedTasks / totalTasks) * 60 : 50;
    // Penalty for revisions
    if (revisionTasks > 0) taskCompletionScore = Math.max(10, taskCompletionScore - revisionTasks * 8);

    const timeScore = activeRatio * 40;
    const calculatedScore = Math.min(100, Math.max(30, Math.round(taskCompletionScore + timeScore)));

    let tier = 'Average';
    let tierColor = '#d97706';
    let tierBg = '#fef3c7';

    if (calculatedScore >= 90) {
      tier = 'Excellent (Tier 1)';
      tierColor = '#16a34a';
      tierBg = '#dcfce7';
    } else if (calculatedScore >= 78) {
      tier = 'Good (Tier 2)';
      tierColor = '#2563eb';
      tierBg = '#eff6ff';
    } else {
      tier = 'Needs Improvement';
      tierColor = '#dc2626';
      tierBg = '#fee2e2';
    }

    return {
      ...emp,
      completedTasks,
      pendingTasks,
      revisionTasks,
      totalTasks,
      activeHours: Math.floor(totalActive / 3600),
      activeMinutes: Math.floor((totalActive % 3600) / 60),
      calculatedScore,
      tier,
      tierColor,
      tierBg,
    };
  });

  const tierOptions: DropdownOption[] = [
    { value: 'all', label: 'All Performance Tiers' },
    { value: 'excellent', label: 'Tier 1: Excellent (>90%)', badgeBg: '#dcfce7', badgeColor: '#16a34a' },
    { value: 'good', label: 'Tier 2: Good (78-89%)', badgeBg: '#eff6ff', badgeColor: '#2563eb' },
    { value: 'improvement', label: 'Needs Improvement (<78%)', badgeBg: '#fee2e2', badgeColor: '#dc2626' },
  ];

  const filteredEmployees = evaluatedEmployees.filter(emp => {
    const nameMatch = emp.user.name.toLowerCase().includes(search.toLowerCase()) ||
      (emp.employeeCode || '').toLowerCase().includes(search.toLowerCase());
    if (tierFilter === 'excellent') return nameMatch && emp.calculatedScore >= 90;
    if (tierFilter === 'good') return nameMatch && emp.calculatedScore >= 78 && emp.calculatedScore < 90;
    if (tierFilter === 'improvement') return nameMatch && emp.calculatedScore < 78;
    return nameMatch;
  });

  return (
    <div style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
      <div className="page-header" style={{ marginBottom: '1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h1 className="page-title" style={{ fontSize: '1.75rem', fontWeight: 800, color: '#0f172a', letterSpacing: '-0.02em' }}>
            Performance Engine
          </h1>
          <p className="page-subtitle" style={{ color: '#64748b', fontSize: '0.875rem' }}>
            Automated evaluation score computed directly from completed vs incompleted tasks, revision rate, and active telemetry ratio.
          </p>
        </div>
        <button
          onClick={() => navigate('/performance/top')}
          style={{
            background: 'linear-gradient(135deg, #3c50e0 0%, #2938b8 100%)',
            color: 'white', border: 'none', borderRadius: '12px', padding: '0.65rem 1.25rem',
            fontWeight: 800, fontSize: '0.875rem', display: 'flex', alignItems: 'center', gap: '0.5rem',
            boxShadow: '0 4px 12px rgba(60, 80, 224, 0.25)', cursor: 'pointer'
          }}
        >
          View Top Performers Leaderboard
        </button>
      </div>

      {/* Filter Toolbar */}
      <div style={{
        display: 'flex', flexWrap: 'wrap', gap: '1rem', alignItems: 'center', justifyContent: 'space-between',
        background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '14px', padding: '0.875rem 1.25rem',
        marginBottom: '1.25rem', boxShadow: '0 1px 3px rgba(0,0,0,0.03)'
      }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center', flex: 1 }}>
          <div style={{ position: 'relative', width: '280px' }}>
            <Search size={14} color="#94a3b8" style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)' }} />
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search by employee name or code..."
              style={{
                width: '100%', padding: '0.55rem 0.85rem 0.55rem 2.2rem',
                background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '10px',
                fontSize: '0.8125rem', outline: 'none'
              }}
            />
          </div>

          <CustomDropdown
            value={tierFilter}
            onChange={setTierFilter}
            options={tierOptions}
            minWidth="240px"
          />
        </div>

        <div style={{ fontSize: '0.8125rem', fontWeight: 700, color: '#64748b' }}>
          Evaluated Employees: <strong style={{ color: '#3c50e0' }}>{filteredEmployees.length}</strong>
        </div>
      </div>

      {/* Main Performance Table */}
      <div className="card" style={{ padding: 0, background: '#ffffff', borderRadius: '16px', border: '1px solid #e2e8f0', overflow: 'hidden' }}>
        <div className="table-wrap">
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0', textAlign: 'left' }}>
                <th style={{ padding: '0.875rem 1.25rem', fontSize: '0.75rem', fontWeight: 800, color: '#64748b' }}>EMPLOYEE</th>
                <th style={{ padding: '0.875rem 1.25rem', fontSize: '0.75rem', fontWeight: 800, color: '#64748b' }}>LOCATION / DEPT</th>
                <th style={{ padding: '0.875rem 1.25rem', fontSize: '0.75rem', fontWeight: 800, color: '#64748b' }}>TASKS COMPLETED</th>
                <th style={{ padding: '0.875rem 1.25rem', fontSize: '0.75rem', fontWeight: 800, color: '#64748b' }}>INCOMPLETE / PENDING</th>
                <th style={{ padding: '0.875rem 1.25rem', fontSize: '0.75rem', fontWeight: 800, color: '#64748b' }}>ACTIVE WORK TIME</th>
                <th style={{ padding: '0.875rem 1.25rem', fontSize: '0.75rem', fontWeight: 800, color: '#64748b' }}>AVG. SCORE</th>
                <th style={{ padding: '0.875rem 1.25rem', fontSize: '0.75rem', fontWeight: 800, color: '#64748b' }}>PERFORMANCE TIER</th>
                <th style={{ padding: '0.875rem 1.25rem', fontSize: '0.75rem', fontWeight: 800, color: '#64748b', textAlign: 'right' }}>ACTIONS</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={8} style={{ textAlign: 'center', padding: '2.5rem', color: '#64748b' }}>Calculating performance metrics...</td></tr>
              ) : filteredEmployees.length === 0 ? (
                <tr><td colSpan={8} style={{ textAlign: 'center', padding: '2.5rem', color: '#64748b' }}>No employees match the filter criteria.</td></tr>
              ) : (
                filteredEmployees.map(emp => {
                  const completionPct = emp.totalTasks > 0 ? Math.round((emp.completedTasks / emp.totalTasks) * 100) : 0;
                  return (
                    <tr key={emp.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                      {/* Clickable Employee Column -> Navigates to /employees/:id */}
                      <td style={{ padding: '1rem 1.25rem' }}>
                        <Link
                          to={`/employees/${emp.id}`}
                          style={{ fontWeight: 700, color: '#3c50e0', textDecoration: 'none', display: 'flex', alignItems: 'center', gap: '0.4rem' }}
                          title="Click to view full employee profile"
                        >
                          <div style={{
                            width: '28px', height: '28px', borderRadius: '50%', background: '#eff2fe', color: '#3c50e0',
                            fontSize: '0.75rem', fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center'
                          }}>
                            {emp.user.name.slice(0, 2).toUpperCase()}
                          </div>
                          <span>{emp.user.name}</span>
                        </Link>
                        <div style={{ fontSize: '0.7rem', color: '#94a3b8', marginLeft: '2rem' }}>{emp.employeeCode || 'UPF_EMP'}</div>
                      </td>

                      <td style={{ padding: '1rem 1.25rem', color: '#475569', fontSize: '0.8125rem', whiteSpace: 'nowrap' }}>
                        {emp.location || 'Bengaluru, Karnataka'}
                      </td>

                      <td style={{ padding: '1rem 1.25rem' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                          <span style={{ fontWeight: 800, color: '#16a34a', fontFamily: 'monospace' }}>
                            {emp.completedTasks} / {emp.totalTasks}
                          </span>
                          <span style={{ fontSize: '0.7rem', color: '#64748b' }}>({completionPct}%)</span>
                        </div>
                      </td>

                      <td style={{ padding: '1rem 1.25rem' }}>
                        <span style={{
                          background: emp.pendingTasks > 0 ? '#fffbeb' : '#f1f5f9',
                          color: emp.pendingTasks > 0 ? '#b45309' : '#64748b',
                          padding: '0.2rem 0.5rem', borderRadius: '6px', fontSize: '0.75rem', fontWeight: 700
                        }}>
                          {emp.pendingTasks} pending {emp.revisionTasks > 0 && `( ${emp.revisionTasks} revisions)`}
                        </span>
                      </td>

                      <td style={{ padding: '1rem 1.25rem', fontFamily: 'monospace', fontWeight: 700, color: '#334155' }}>
                        {emp.activeHours}h {emp.activeMinutes}m
                      </td>

                      {/* AVG. SCORE Column */}
                      <td style={{ padding: '1rem 1.25rem' }}>
                        <div style={{
                          display: 'inline-flex', alignItems: 'center', gap: '0.35rem',
                          background: emp.tierBg, color: emp.tierColor,
                          padding: '0.3rem 0.65rem', borderRadius: '8px', fontWeight: 800, fontSize: '0.875rem'
                        }}>
                          <Award size={15} />
                          {emp.calculatedScore}%
                        </div>
                      </td>

                      {/* Performance Tier */}
                      <td style={{ padding: '1rem 1.25rem' }}>
                        <span style={{
                          background: emp.tierBg, color: emp.tierColor,
                          padding: '0.25rem 0.6rem', borderRadius: '8px', fontSize: '0.75rem', fontWeight: 800
                        }}>
                          {emp.tier}
                        </span>
                      </td>

                      <td style={{ padding: '1rem 1.25rem', textAlign: 'right' }}>
                        <button
                          onClick={() => navigate(`/employees/${emp.id}`)}
                          style={{
                            padding: '0.4rem 0.8rem', background: '#f8fafc', border: '1px solid #e2e8f0',
                            borderRadius: '8px', fontSize: '0.75rem', fontWeight: 700, color: '#475569', cursor: 'pointer'
                          }}
                        >
                          View Stats
                        </button>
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
