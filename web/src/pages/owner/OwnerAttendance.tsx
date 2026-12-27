import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../lib/api';
import { Calendar, User, Search } from 'lucide-react';
import { useSSE } from '../../hooks/useSSE';
import CustomDropdown, { type DropdownOption } from '../../components/CustomDropdown';

export default function OwnerAttendance() {
  const [employees, setEmployees] = useState<any[]>([]);
  const [attendanceRecords, setAttendanceRecords] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  // Manual Entry Form State
  const [selectedEmp, setSelectedEmp] = useState('');
  const [dateVal, setDateVal] = useState(new Date().toISOString().slice(0, 10));
  const [statusVal, setStatusVal] = useState('present');
  const [loginTimeVal, setLoginTimeVal] = useState('09:00');
  const [logoutTimeVal, setLogoutTimeVal] = useState('17:30');
  const [notesVal, setNotesVal] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const [eRes, aRes] = await Promise.all([
        api.get('/employees'),
        api.get('/attendance'),
      ]);
      setEmployees(eRes.data.employees || []);
      setAttendanceRecords(aRes.data.records || []);
      if (eRes.data.employees?.length > 0 && !selectedEmp) {
        setSelectedEmp(eRes.data.employees[0].id);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Refresh when an employee marks their own attendance
  useSSE({ attendance_updated: () => { loadData(); } });

  const handleMark = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEmp || !dateVal) return;
    setIsSubmitting(true);
    try {
      await api.post('/attendance/manual', {
        employeeId: selectedEmp,
        date: dateVal,
        status: statusVal,
        loginTime: statusVal === 'present' ? loginTimeVal : undefined,
        logoutTime: statusVal === 'present' ? logoutTimeVal : undefined,
        notes: notesVal || undefined,
      });
      setNotesVal('');
      loadData();
    } catch (err) {
      console.error(err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const formatTime = (isoString?: string) => {
    if (!isoString) return 'N/A';
    return new Date(isoString).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  const employeeOptions: DropdownOption[] = employees.map(e => ({
    value: e.id,
    label: e.user.name,
    badge: e.employeeCode || e.location || 'BLR Office',
  }));

  const statusOptions: DropdownOption[] = [
    { value: 'present', label: 'Present', badgeBg: '#dcfce7', badgeColor: '#16a34a' },
    { value: 'absent', label: 'Absent', badgeBg: '#fee2e2', badgeColor: '#dc2626' },
    { value: 'partial', label: 'Partial Day', badgeBg: '#fef3c7', badgeColor: '#d97706' },
  ];

  const filteredRecords = attendanceRecords.filter(r => {
    const name = (r.employee?.user?.name || '').toLowerCase();
    const code = (r.employee?.employeeCode || '').toLowerCase();
    return name.includes(search.toLowerCase()) || code.includes(search.toLowerCase());
  });

  return (
    <div style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
      <div className="page-header" style={{ marginBottom: '1.5rem' }}>
        <h1 className="page-title" style={{ fontSize: '1.75rem', fontWeight: 800, color: '#0f172a', letterSpacing: '-0.02em' }}>
          Attendance Management
        </h1>
        <p className="page-subtitle" style={{ color: '#64748b', fontSize: '0.875rem' }}>
          Agent check-in/check-out session logs, exact login/logout timestamps, and manual attendance overrides.
        </p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '360px 1fr', gap: '1.5rem', alignItems: 'start' }}>
        
        {/* ========================================================================= */}
        {/* REDESIGNED MANUAL ATTENDANCE ENTRY CARD                                   */}
        {/* ========================================================================= */}
        <div className="card" style={{
          background: '#ffffff', borderRadius: '20px', border: '1px solid #e2e8f0',
          padding: '1.5rem', boxShadow: '0 1px 3px rgba(0,0,0,0.04)'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1.25rem' }}>
            <div style={{ width: '40px', height: '40px', borderRadius: '12px', background: '#eff2fe', color: '#3c50e0', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Calendar size={20} />
            </div>
            <div>
              <h3 style={{ fontSize: '1.05rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>Mark / Edit Attendance</h3>
              <p style={{ fontSize: '0.75rem', color: '#64748b', margin: '2px 0 0 0' }}>Record manual check-ins &amp; leaves</p>
            </div>
          </div>

          <form onSubmit={handleMark} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            {/* Custom Employee Dropdown */}
            <div>
              <label style={{ display: 'block', fontSize: '0.8125rem', fontWeight: 800, color: '#334155', marginBottom: '0.35rem' }}>
                Employee *
              </label>
              <CustomDropdown
                value={selectedEmp}
                onChange={setSelectedEmp}
                options={employeeOptions}
                icon={<User size={15} />}
                placeholder="Select employee..."
                width="100%"
              />
            </div>

            {/* Date Input */}
            <div>
              <label style={{ display: 'block', fontSize: '0.8125rem', fontWeight: 800, color: '#334155', marginBottom: '0.35rem' }}>
                Date *
              </label>
              <input
                type="date"
                required
                value={dateVal}
                onChange={e => setDateVal(e.target.value)}
                style={{
                  width: '100%', padding: '0.65rem 0.85rem',
                  background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '12px',
                  fontSize: '0.875rem', fontWeight: 600, color: '#0f172a', outline: 'none'
                }}
              />
            </div>

            {/* Custom Status Dropdown */}
            <div>
              <label style={{ display: 'block', fontSize: '0.8125rem', fontWeight: 800, color: '#334155', marginBottom: '0.35rem' }}>
                Attendance Status *
              </label>
              <CustomDropdown
                value={statusVal}
                onChange={setStatusVal}
                options={statusOptions}
                placeholder="Select status..."
                width="100%"
              />
            </div>

            {statusVal === 'present' && (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 800, color: '#334155', marginBottom: '0.25rem' }}>
                    Login Time
                  </label>
                  <input
                    type="time"
                    value={loginTimeVal}
                    onChange={e => setLoginTimeVal(e.target.value)}
                    style={{
                      width: '100%', padding: '0.6rem 0.75rem',
                      background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '10px',
                      fontSize: '0.8125rem', fontWeight: 600, color: '#0f172a', outline: 'none'
                    }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 800, color: '#334155', marginBottom: '0.25rem' }}>
                    Logout Time
                  </label>
                  <input
                    type="time"
                    value={logoutTimeVal}
                    onChange={e => setLogoutTimeVal(e.target.value)}
                    style={{
                      width: '100%', padding: '0.6rem 0.75rem',
                      background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '10px',
                      fontSize: '0.8125rem', fontWeight: 600, color: '#0f172a', outline: 'none'
                    }}
                  />
                </div>
              </div>
            )}

            <div>
              <label style={{ display: 'block', fontSize: '0.8125rem', fontWeight: 800, color: '#334155', marginBottom: '0.35rem' }}>
                Notes / Leave Reason
              </label>
              <input
                value={notesVal}
                onChange={e => setNotesVal(e.target.value)}
                placeholder="e.g. On-site assignment, half-day leave..."
                style={{
                  width: '100%', padding: '0.65rem 0.85rem',
                  background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '12px',
                  fontSize: '0.8125rem', fontWeight: 500, color: '#0f172a', outline: 'none'
                }}
              />
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              style={{
                width: '100%', padding: '0.75rem', borderRadius: '12px',
                background: 'linear-gradient(135deg, #3c50e0 0%, #2938b8 100%)',
                border: 'none', fontSize: '0.875rem', fontWeight: 800, color: '#ffffff',
                boxShadow: '0 4px 12px rgba(60, 80, 224, 0.25)', cursor: 'pointer', marginTop: '0.5rem'
              }}
            >
              Save Attendance Record
            </button>
          </form>
        </div>

        {/* ========================================================================= */}
        {/* ATTENDANCE HISTORY TABLE WITH CLICKABLE EMPLOYEE COLUMN                   */}
        {/* ========================================================================= */}
        <div className="card" style={{ padding: 0, background: '#ffffff', borderRadius: '20px', border: '1px solid #e2e8f0', overflow: 'hidden' }}>
          <div style={{ padding: '1rem 1.25rem', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ position: 'relative', width: '280px' }}>
              <Search size={14} color="#94a3b8" style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)' }} />
              <input
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Search by employee..."
                style={{
                  width: '100%', padding: '0.5rem 0.75rem 0.5rem 2.2rem',
                  background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '10px',
                  fontSize: '0.8125rem', outline: 'none'
                }}
              />
            </div>
            <div style={{ fontSize: '0.8125rem', fontWeight: 700, color: '#64748b' }}>
              Showing {filteredRecords.length} records
            </div>
          </div>

          <div className="table-wrap">
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0', textAlign: 'left' }}>
                  <th style={{ padding: '0.875rem 1.25rem', fontSize: '0.75rem', fontWeight: 800, color: '#64748b' }}>DATE</th>
                  <th style={{ padding: '0.875rem 1.25rem', fontSize: '0.75rem', fontWeight: 800, color: '#64748b' }}>EMPLOYEE</th>
                  <th style={{ padding: '0.875rem 1.25rem', fontSize: '0.75rem', fontWeight: 800, color: '#64748b' }}>STATUS</th>
                  <th style={{ padding: '0.875rem 1.25rem', fontSize: '0.75rem', fontWeight: 800, color: '#64748b' }}>LOGIN TIME</th>
                  <th style={{ padding: '0.875rem 1.25rem', fontSize: '0.75rem', fontWeight: 800, color: '#64748b' }}>LOGOUT TIME</th>
                  <th style={{ padding: '0.875rem 1.25rem', fontSize: '0.75rem', fontWeight: 800, color: '#64748b' }}>SOURCE</th>
                  <th style={{ padding: '0.875rem 1.25rem', fontSize: '0.75rem', fontWeight: 800, color: '#64748b' }}>NOTES</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan={7} style={{ textAlign: 'center', padding: '2.5rem', color: '#64748b' }}>Loading records...</td></tr>
                ) : filteredRecords.length === 0 ? (
                  <tr><td colSpan={7} style={{ textAlign: 'center', padding: '2.5rem', color: '#64748b' }}>No attendance records found.</td></tr>
                ) : (
                  filteredRecords.map(r => (
                    <tr key={r.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                      <td style={{ padding: '1rem 1.25rem', fontWeight: 700, color: '#0f172a', whiteSpace: 'nowrap' }}>
                        {new Date(r.date).toLocaleDateString('en-IN', { weekday: 'short', month: 'short', day: 'numeric' })}
                      </td>
                      {/* Clickable Employee Column -> Navigates to /employees/:id */}
                      <td style={{ padding: '1rem 1.25rem' }}>
                        <Link
                          to={`/employees/${r.employeeId}`}
                          style={{ fontWeight: 700, color: '#3c50e0', textDecoration: 'none', display: 'flex', alignItems: 'center', gap: '0.35rem' }}
                          title="Click to view full employee profile"
                        >
                          <User size={14} /> {r.employee?.user?.name || 'Employee'}
                        </Link>
                        <div style={{ fontSize: '0.7rem', color: '#94a3b8' }}>{r.employee?.employeeCode}</div>
                      </td>
                      <td style={{ padding: '1rem 1.25rem' }}>
                        <span style={{
                          background: r.status === 'present' ? '#dcfce7' : r.status === 'partial' ? '#fef3c7' : '#fee2e2',
                          color: r.status === 'present' ? '#16a34a' : r.status === 'partial' ? '#d97706' : '#dc2626',
                          padding: '0.25rem 0.55rem', borderRadius: '6px', fontSize: '0.75rem', fontWeight: 800, textTransform: 'capitalize'
                        }}>
                          {r.status}
                        </span>
                      </td>
                      <td style={{ padding: '1rem 1.25rem', fontFamily: 'monospace', fontWeight: 700, color: '#334155' }}>
                        {formatTime(r.loginTime)}
                      </td>
                      <td style={{ padding: '1rem 1.25rem', fontFamily: 'monospace', fontWeight: 700, color: '#334155' }}>
                        {formatTime(r.logoutTime)}
                      </td>
                      <td style={{ padding: '1rem 1.25rem', fontSize: '0.8125rem', color: '#64748b' }}>
                        <span style={{ background: '#f8fafc', border: '1px solid #e2e8f0', padding: '0.15rem 0.45rem', borderRadius: '4px', fontSize: '0.7rem', fontWeight: 700 }}>
                          {r.source || 'agent_session'}
                        </span>
                      </td>
                      <td style={{ padding: '1rem 1.25rem', fontSize: '0.8125rem', color: '#64748b' }}>
                        {r.notes || 'N/A'}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

      </div>
    </div>
  );
}
