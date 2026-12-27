import { useEffect, useState } from 'react';
import { api } from '../../lib/api';

interface WorkloadEmployee {
  employeeId: string;
  name: string;
  employeeCode: string;
  department: string;
  activeTasks: number;
  highPriorityTasks: number;
  totalTargetUnits: number;
  estimatedMinutes: number;
  activeSeconds: number;
  status: 'working' | 'completed' | 'offline';
}

interface DepartmentRow {
  name: string;
  planned: number;
  actual: string;
  status: string;
  statusBg: string;
  statusFg: string;
  lead: string;
}

function buildDeptRows(employees: WorkloadEmployee[]): DepartmentRow[] {
  const deptMap: Record<string, WorkloadEmployee[]> = {};
  for (const emp of employees) {
    if (!deptMap[emp.department]) deptMap[emp.department] = [];
    deptMap[emp.department].push(emp);
  }

  return Object.entries(deptMap).map(([dept, emps]) => {
    const totalTargetUnits = emps.reduce((s, e) => s + e.totalTargetUnits, 0);
    const totalEstimatedHours =
      Math.round((emps.reduce((s, e) => s + e.estimatedMinutes, 0) / 60) * 10) / 10;
    const workingCount = emps.filter(e => e.status === 'working').length;
    const utilPct = emps.length > 0 ? Math.round((workingCount / emps.length) * 100) : 0;

    let status: string;
    let statusBg: string;
    let statusFg: string;
    if (utilPct > 85) {
      status = `Over Capacity (+${utilPct - 80}%)`;
      statusBg = '#fee2e2';
      statusFg = '#dc2626';
    } else if (utilPct < 40) {
      status = `Underutilized (-${80 - utilPct}%)`;
      statusBg = '#fef3c7';
      statusFg = '#d97706';
    } else {
      status = 'Balanced';
      statusBg = '#dcfce7';
      statusFg = '#16a34a';
    }

    const lead = emps.reduce((a, b) => (a.activeTasks >= b.activeTasks ? a : b), emps[0]);

    return {
      name: dept,
      planned: totalTargetUnits,
      actual: `${totalEstimatedHours}h`,
      status,
      statusBg,
      statusFg,
      lead: lead?.name ?? 'N/A',
    };
  });
}

export default function OwnerWorkload() {
  const [employees, setEmployees] = useState<WorkloadEmployee[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .get('/reports/workload')
      .then((r: any) => setEmployees(r.data.workload ?? []))
      .catch(() => setError('Failed to load workload data'))
      .finally(() => setLoading(false));
  }, []);

  const departments = buildDeptRows(employees);

  const totalPlanned = employees.reduce((s, e) => s + e.totalTargetUnits, 0);
  const totalEstimatedHours =
    Math.round((employees.reduce((s, e) => s + e.estimatedMinutes, 0) / 60) * 10) / 10;
  const overloadDepts = departments.filter(d => d.statusFg === '#dc2626').length;
  const utilPct =
    totalPlanned > 0
      ? Math.round((totalEstimatedHours / (totalPlanned / 60)) * 1000) / 10
      : 0;

  return (
    <div style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
      <div className="page-header" style={{ marginBottom: '1.5rem' }}>
        <h1 className="page-title" style={{ fontSize: '1.75rem', fontWeight: 800, color: '#0f172a' }}>Workload Distribution &amp; Capacity Planning</h1>
        <p className="page-subtitle" style={{ color: '#64748b', fontSize: '0.875rem' }}>Department planned hours vs. actual active hours, overload detection, and team capacity balancing.</p>
      </div>

      {loading && <div style={{ color: '#64748b', padding: '1rem' }}>Loading...</div>}
      {error && <div style={{ color: '#dc2626', padding: '1rem' }}>{error}</div>}

      {!loading && !error && (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '1.25rem', marginBottom: '1.5rem' }}>
            <div style={{ background: '#ffffff', borderRadius: '16px', padding: '1.25rem', border: '1px solid #e2e8f0' }}>
              <div style={{ fontSize: '0.75rem', fontWeight: 800, color: '#64748b' }}>TOTAL PLANNED UNITS</div>
              <div style={{ fontSize: '1.75rem', fontWeight: 800, color: '#0f172a', marginTop: '0.25rem' }}>{totalPlanned.toLocaleString()}</div>
            </div>
            <div style={{ background: '#ffffff', borderRadius: '16px', padding: '1.25rem', border: '1px solid #e2e8f0' }}>
              <div style={{ fontSize: '0.75rem', fontWeight: 800, color: '#64748b' }}>ACTUAL ACTIVE HOURS</div>
              <div style={{ fontSize: '1.75rem', fontWeight: 800, color: '#2563eb', marginTop: '0.25rem' }}>{totalEstimatedHours} hrs</div>
            </div>
            <div style={{ background: '#ffffff', borderRadius: '16px', padding: '1.25rem', border: '1px solid #e2e8f0' }}>
              <div style={{ fontSize: '0.75rem', fontWeight: 800, color: '#64748b' }}>CAPACITY UTILIZATION</div>
              <div style={{ fontSize: '1.75rem', fontWeight: 800, color: '#16a34a', marginTop: '0.25rem' }}>{utilPct}%</div>
            </div>
            <div style={{ background: '#ffffff', borderRadius: '16px', padding: '1.25rem', border: '1px solid #e2e8f0' }}>
              <div style={{ fontSize: '0.75rem', fontWeight: 800, color: '#64748b' }}>OVERLOAD ALERT</div>
              <div style={{ fontSize: '1.75rem', fontWeight: 800, color: '#dc2626', marginTop: '0.25rem' }}>{overloadDepts} Dept{overloadDepts !== 1 ? 's' : ''}</div>
            </div>
          </div>

          <div className="card" style={{ padding: 0, background: '#ffffff', borderRadius: '16px', border: '1px solid #e2e8f0', overflow: 'hidden' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0', textAlign: 'left' }}>
                  <th style={{ padding: '0.875rem 1.25rem', fontSize: '0.75rem', fontWeight: 800, color: '#64748b' }}>DEPARTMENT</th>
                  <th style={{ padding: '0.875rem 1.25rem', fontSize: '0.75rem', fontWeight: 800, color: '#64748b' }}>PLANNED UNITS</th>
                  <th style={{ padding: '0.875rem 1.25rem', fontSize: '0.75rem', fontWeight: 800, color: '#64748b' }}>ACTUAL ACTIVE HOURS</th>
                  <th style={{ padding: '0.875rem 1.25rem', fontSize: '0.75rem', fontWeight: 800, color: '#64748b' }}>CAPACITY STATUS</th>
                  <th style={{ padding: '0.875rem 1.25rem', fontSize: '0.75rem', fontWeight: 800, color: '#64748b' }}>TEAM LEAD</th>
                </tr>
              </thead>
              <tbody>
                {departments.map(d => (
                  <tr key={d.name} style={{ borderBottom: '1px solid #f1f5f9' }}>
                    <td style={{ padding: '1rem 1.25rem', fontWeight: 800, color: '#0f172a' }}>{d.name}</td>
                    <td style={{ padding: '1rem 1.25rem', fontFamily: 'monospace', fontWeight: 700 }}>{d.planned.toLocaleString()}</td>
                    <td style={{ padding: '1rem 1.25rem', fontFamily: 'monospace', fontWeight: 700, color: '#2563eb' }}>{d.actual}</td>
                    <td style={{ padding: '1rem 1.25rem' }}>
                      <span style={{ background: d.statusBg, color: d.statusFg, padding: '0.25rem 0.625rem', borderRadius: '8px', fontSize: '0.75rem', fontWeight: 800 }}>
                        {d.status}
                      </span>
                    </td>
                    <td style={{ padding: '1rem 1.25rem', color: '#334155', fontWeight: 600 }}>{d.lead}</td>
                  </tr>
                ))}
                {departments.length === 0 && (
                  <tr>
                    <td colSpan={5} style={{ padding: '2rem 1.25rem', textAlign: 'center', color: '#94a3b8' }}>No workload data available.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}

