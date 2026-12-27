import { useState, useEffect } from 'react';
import { api } from '../../lib/api';
import { useAuth } from '../../contexts/AuthContext';
import { Target, Plus, CheckCircle, Clock, X } from 'lucide-react';

interface Goal {
  id: string;
  title: string;
  description: string | null;
  targetDate: string | null;
  status: string;
  createdAt: string;
}

export default function EmployeeGoals() {
  const { user } = useAuth();
  const [goals, setGoals] = useState<Goal[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ title: '', description: '', targetDate: '' });
  const [saving, setSaving] = useState(false);

  const fetchGoals = () => {
    api.get('/employees/goals')
      .then((r: any) => setGoals(r.data.goals || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetchGoals(); }, [user?.employeeId]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    setSaving(true);
    try {
      await api.post('/employees/goals', {
        title: form.title,
        description: form.description || null,
        targetDate: form.targetDate || null,
      });
      setForm({ title: '', description: '', targetDate: '' });
      setShowForm(false);
      fetchGoals();
    } catch {
    } finally {
      setSaving(false);
    }
  };

  const statusConfig: Record<string, { label: string; color: string; icon: any }> = {
    active: { label: 'Active', color: '#2563eb', icon: Target },
    completed: { label: 'Completed', color: '#16a34a', icon: CheckCircle },
    paused: { label: 'Paused', color: '#d97706', icon: Clock },
  };

  return (
    <div style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.75rem' }}>
        <div>
          <h1 style={{ fontSize: '1.75rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>My Goals</h1>
          <p style={{ color: '#64748b', fontSize: '0.875rem', marginTop: '4px' }}>Track your personal work goals and progress milestones.</p>
        </div>
        <button
          onClick={() => setShowForm(!showForm)}
          style={{
            background: 'linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%)',
            color: 'white', border: 'none', borderRadius: '12px',
            padding: '0.6rem 1.25rem', fontSize: '0.875rem', fontWeight: 700,
            cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.5rem',
            boxShadow: '0 4px 12px rgba(37,99,235,0.2)'
          }}
        >
          <Plus size={16} /> Add Goal
        </button>
      </div>

      {/* Add Goal Form */}
      {showForm && (
        <div style={{
          background: '#ffffff', borderRadius: '16px', border: '1px solid #dbeafe',
          padding: '1.5rem', marginBottom: '1.5rem', boxShadow: '0 4px 16px rgba(37,99,235,0.08)'
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
            <h3 style={{ fontWeight: 800, color: '#0f172a', margin: 0, fontSize: '1rem' }}>New Goal</h3>
            <button onClick={() => setShowForm(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748b' }}>
              <X size={18} />
            </button>
          </div>
          <form onSubmit={handleCreate} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <input
              value={form.title}
              onChange={e => setForm(f => ({ ...f, title: e.target.value }))}
              placeholder="Goal title *"
              required
              style={{
                padding: '0.75rem 1rem', borderRadius: '10px', border: '1.5px solid #e2e8f0',
                fontSize: '0.9rem', fontWeight: 600, color: '#0f172a', outline: 'none',
                background: '#f8fafc'
              }}
            />
            <textarea
              value={form.description}
              onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
              placeholder="Description (optional)"
              rows={2}
              style={{
                padding: '0.75rem 1rem', borderRadius: '10px', border: '1.5px solid #e2e8f0',
                fontSize: '0.875rem', color: '#334155', outline: 'none', resize: 'vertical',
                background: '#f8fafc', fontFamily: 'inherit'
              }}
            />
            <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
              <div style={{ flex: 1 }}>
                <label style={{ fontSize: '0.8rem', fontWeight: 700, color: '#64748b' }}>Target Date (optional)</label>
                <input
                  type="date"
                  value={form.targetDate}
                  onChange={e => setForm(f => ({ ...f, targetDate: e.target.value }))}
                  style={{
                    marginTop: '4px', width: '100%', padding: '0.625rem 0.875rem', borderRadius: '10px',
                    border: '1.5px solid #e2e8f0', fontSize: '0.875rem', color: '#334155', background: '#f8fafc'
                  }}
                />
              </div>
              <button
                type="submit"
                disabled={saving}
                style={{
                  marginTop: '20px', padding: '0.65rem 1.5rem', borderRadius: '10px',
                  background: '#2563eb', color: 'white', border: 'none', fontWeight: 700,
                  fontSize: '0.875rem', cursor: 'pointer', opacity: saving ? 0.6 : 1
                }}
              >
                {saving ? 'Saving...' : 'Save Goal'}
              </button>
            </div>
          </form>
        </div>
      )}

      {loading ? (
        <div style={{ textAlign: 'center', color: '#64748b', padding: '3rem' }}>Loading goals...</div>
      ) : goals.length === 0 ? (
        <div style={{
          background: '#ffffff', borderRadius: '16px', border: '1px solid #e2e8f0',
          padding: '3rem', textAlign: 'center'
        }}>
          <Target size={48} color="#cbd5e1" style={{ marginBottom: '1rem' }} />
          <div style={{ fontWeight: 700, color: '#0f172a', fontSize: '1.1rem' }}>No goals set yet</div>
          <div style={{ color: '#64748b', fontSize: '0.875rem', marginTop: '4px', maxWidth: '360px', margin: '4px auto 0' }}>
            Create personal work goals to track your progress and stay motivated.
          </div>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {goals.map((goal: Goal) => {
            const cfg = statusConfig[goal.status] || statusConfig.active;
            const Icon = cfg.icon;
            const isOverdue = goal.targetDate && new Date(goal.targetDate) < new Date() && goal.status !== 'completed';
            return (
              <div key={goal.id} style={{
                background: '#ffffff', borderRadius: '14px', border: '1px solid #e2e8f0',
                padding: '1.25rem 1.5rem', display: 'flex', alignItems: 'flex-start', gap: '1rem',
                boxShadow: '0 2px 8px rgba(0,0,0,0.03)'
              }}>
                <div style={{
                  width: '40px', height: '40px', borderRadius: '12px',
                  background: cfg.color + '12', color: cfg.color,
                  display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0
                }}>
                  <Icon size={20} />
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.5rem' }}>
                    <div style={{ fontWeight: 800, color: '#0f172a', fontSize: '0.95rem' }}>{goal.title}</div>
                    <span style={{
                      background: cfg.color + '15', color: cfg.color,
                      padding: '0.2rem 0.625rem', borderRadius: '8px', fontSize: '0.75rem', fontWeight: 800, flexShrink: 0
                    }}>
                      {cfg.label}
                    </span>
                  </div>
                  {goal.description && (
                    <div style={{ fontSize: '0.8125rem', color: '#64748b', marginTop: '4px' }}>{goal.description}</div>
                  )}
                  <div style={{ display: 'flex', gap: '1rem', marginTop: '0.625rem', fontSize: '0.75rem', color: '#94a3b8' }}>
                    <span>Created: {new Date(goal.createdAt).toLocaleDateString('en-IN')}</span>
                    {goal.targetDate && (
                      <span style={{ color: isOverdue ? '#dc2626' : '#64748b', fontWeight: isOverdue ? 700 : 400 }}>
                        Target: {new Date(goal.targetDate).toLocaleDateString('en-IN')}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

