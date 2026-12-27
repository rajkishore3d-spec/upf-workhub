import { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { api } from '../../lib/api';
import { User, MapPin, Briefcase, Hash, TrendingUp, Clock, CheckSquare, Star } from 'lucide-react';

export default function EmployeeProfile() {
  const { user } = useAuth();
  const [profile, setProfile] = useState<any>(null);
  const [daily, setDaily] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user?.employeeId) return;
    Promise.all([
      api.get(`/employees/${user.employeeId}`),
      api.get('/reports/employee-daily'),
    ]).then(([empRes, dailyRes]: any[]) => {
      setProfile(empRes.data.employee);
      setDaily(dailyRes.data);
    }).catch(() => {}).finally(() => setLoading(false));
  }, [user?.employeeId]);

  const initials = user?.name
    ? user.name.split(' ').map((n: string) => n[0]).join('').toUpperCase().slice(0, 2)
    : 'EMP';

  const tierColor = (tier: string) =>
    tier === 'Excellent' ? '#2563eb' : tier === 'Good' ? '#16a34a' : tier === 'Average' ? '#d97706' : '#dc2626';

  return (
    <div style={{ fontFamily: "'Plus Jakarta Sans', sans-serif", maxWidth: '960px' }}>
      <div style={{ marginBottom: '1.75rem' }}>
        <h1 style={{ fontSize: '1.75rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>My Profile</h1>
        <p style={{ color: '#64748b', fontSize: '0.875rem', marginTop: '4px' }}>Your account details, employee information, and today's performance snapshot.</p>
      </div>

      {loading ? (
        <div style={{ textAlign: 'center', color: '#64748b', padding: '3rem' }}>Loading profile...</div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          {/* Profile Card */}
          <div style={{ background: '#ffffff', borderRadius: '20px', border: '1px solid #e2e8f0', overflow: 'hidden', boxShadow: '0 2px 12px rgba(0,0,0,0.04)' }}>
            {/* Cover Banner */}
            <div style={{ height: '100px', background: 'linear-gradient(135deg, #2563eb 0%, #1d4ed8 60%, #7c3aed 100%)' }} />
            <div style={{ padding: '0 2rem 2rem', position: 'relative' }}>
              {/* Avatar */}
              <div style={{
                position: 'absolute', top: '-36px',
                width: '72px', height: '72px', borderRadius: '50%',
                background: 'linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%)',
                color: 'white', fontWeight: 800, fontSize: '1.5rem',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                border: '4px solid white', boxShadow: '0 4px 16px rgba(37,99,235,0.3)'
              }}>
                {initials}
              </div>

              <div style={{ paddingTop: '2.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
                <div>
                  <h2 style={{ fontSize: '1.5rem', fontWeight: 800, color: '#0f172a', margin: '0 0 4px' }}>{user?.name}</h2>
                  <div style={{ fontSize: '0.875rem', color: '#64748b', display: 'flex', alignItems: 'center', gap: '1rem' }}>
                    <span style={{ display: 'flex', alignItems: 'center', gap: '0.375rem' }}>
                      <User size={14} /> Employee
                    </span>
                    {profile?.employeeCode && (
                      <span style={{ display: 'flex', alignItems: 'center', gap: '0.375rem', fontFamily: 'monospace', fontWeight: 700, color: '#2563eb' }}>
                        <Hash size={13} /> {profile.employeeCode}
                      </span>
                    )}
                  </div>
                </div>
                {daily?.tier && (
                  <span style={{
                    background: tierColor(daily.tier) + '15', color: tierColor(daily.tier),
                    padding: '0.4rem 1rem', borderRadius: '999px', fontSize: '0.8rem', fontWeight: 800
                  }}>
                    {daily.tier} Performer
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Info Grid */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.25rem' }}>
            {/* Employee Details */}
            <div style={{ background: '#ffffff', borderRadius: '16px', border: '1px solid #e2e8f0', padding: '1.5rem' }}>
              <h3 style={{ fontSize: '1rem', fontWeight: 800, color: '#0f172a', margin: '0 0 1.25rem' }}>Employee Details</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.875rem' }}>
                {[
                  { icon: Hash, label: 'Employee Code', value: profile?.employeeCode || 'N/A' },
                  { icon: Briefcase, label: 'Department', value: profile?.department || 'N/A' },
                  { icon: MapPin, label: 'Location', value: profile?.location || 'N/A' },
                  { icon: Star, label: 'Manager Rating', value: profile?.managerRating ? `${profile.managerRating}/100` : 'N/A' },
                ].map(item => (
                  <div key={item.label} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: '0.875rem', borderBottom: '1px solid #f1f5f9' }}>
                    <span style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.875rem', color: '#64748b' }}>
                      <item.icon size={15} /> {item.label}
                    </span>
                    <span style={{ fontWeight: 700, color: '#0f172a', fontSize: '0.875rem' }}>{item.value}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Today's Performance */}
            <div style={{ background: '#ffffff', borderRadius: '16px', border: '1px solid #e2e8f0', padding: '1.5rem' }}>
              <h3 style={{ fontSize: '1rem', fontWeight: 800, color: '#0f172a', margin: '0 0 1.25rem' }}>Today's Performance</h3>
              {!daily ? (
                <div style={{ color: '#64748b', fontSize: '0.875rem' }}>No session data yet for today.</div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                  {[
                    { icon: Clock, label: 'Active Time', value: `${Math.round(daily.activeHours * 10) / 10}h`, color: '#16a34a' },
                    { icon: Clock, label: 'Idle Time', value: `${Math.round(daily.idleHours * 10) / 10}h`, color: '#d97706' },
                    { icon: CheckSquare, label: 'Tasks Done', value: `${daily.tasksCompleted} / ${daily.tasksTotal}`, color: '#2563eb' },
                    { icon: TrendingUp, label: 'Daily Score', value: daily.dailyScore ? `${daily.dailyScore}%` : 'N/A', color: daily.dailyScore >= 80 ? '#16a34a' : '#d97706' },
                  ].map(item => (
                    <div key={item.label} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.625rem 0.875rem', background: '#f8fafc', borderRadius: '10px' }}>
                      <span style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.875rem', color: '#64748b' }}>
                        <item.icon size={15} /> {item.label}
                      </span>
                      <span style={{ fontWeight: 800, color: item.color, fontSize: '0.95rem' }}>{item.value}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Score Breakdown */}
          {daily?.scoreBreakdown && (
            <div style={{ background: '#ffffff', borderRadius: '16px', border: '1px solid #e2e8f0', padding: '1.5rem' }}>
              <h3 style={{ fontSize: '1rem', fontWeight: 800, color: '#0f172a', margin: '0 0 1.25rem' }}>
                Performance Score Breakdown
                <span style={{ marginLeft: '0.75rem', fontSize: '0.8rem', fontWeight: 600, color: '#64748b' }}>
                  (Output 35% + Quality 25% + On-time 15% + Attendance 10% + Manager Rating 15%)
                </span>
              </h3>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '1rem' }}>
                {[
                  { label: 'Output', value: daily.scoreBreakdown.outputScore, weight: '35%', color: '#2563eb' },
                  { label: 'Quality', value: daily.scoreBreakdown.qualityScore, weight: '25%', color: '#16a34a' },
                  { label: 'On-time', value: daily.scoreBreakdown.onTimeScore, weight: '15%', color: '#d97706' },
                  { label: 'Attendance', value: daily.scoreBreakdown.attendanceScore, weight: '10%', color: '#9333ea' },
                  { label: 'Manager', value: daily.scoreBreakdown.managerRating, weight: '15%', color: '#0891b2' },
                ].map(item => (
                  <div key={item.label} style={{ textAlign: 'center', padding: '1rem', background: '#f8fafc', borderRadius: '14px', border: '1px solid #e2e8f0' }}>
                    <div style={{ fontSize: '1.75rem', fontWeight: 800, color: item.color }}>{item.value}%</div>
                    <div style={{ fontSize: '0.8rem', fontWeight: 700, color: '#0f172a', marginTop: '4px' }}>{item.label}</div>
                    <div style={{ fontSize: '0.7rem', color: '#94a3b8' }}>{item.weight}</div>
                    <div style={{ marginTop: '0.5rem', height: '4px', background: '#e2e8f0', borderRadius: '999px', overflow: 'hidden' }}>
                      <div style={{ width: `${item.value}%`, height: '100%', background: item.color, borderRadius: '999px' }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
