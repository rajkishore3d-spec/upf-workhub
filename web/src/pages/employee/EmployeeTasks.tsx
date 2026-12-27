import { useState, useEffect, useCallback } from 'react';
import { api } from '../../lib/api';
import { useSSE } from '../../hooks/useSSE';
import { Play, Pause, Send } from 'lucide-react';
import ProofImagePicker from '../../components/ProofImagePicker';
import { uploadProofImage, proofErrorMessage } from '../../lib/proof';

export default function EmployeeTasks() {
  const [tasks, setTasks] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitTask, setSubmitTask] = useState<any | null>(null);

  // Submit proof state
  const [completedCount, setCompletedCount] = useState('');
  const [notes, setNotes] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [proofImage, setProofImage] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');

  // Lock background scroll on modal open
  useEffect(() => {
    if (submitTask) {
      setProofImage(null); setSubmitError('');
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
    }
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [submitTask]);

  const loadTasks = useCallback(async () => {
    try {
      const res = await api.get('/tasks');
      setTasks(res.data.tasks);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTasks();
  }, [loadTasks]);

  useSSE({
    task_updated: () => { loadTasks(); },
  });

  const handleStart = async (id: string) => {
    try {
      await api.patch(`/tasks/${id}/start`);
      loadTasks();
    } catch (e) {
      console.error(e);
    }
  };

  const handlePause = async (id: string) => {
    try {
      await api.patch(`/tasks/${id}/pause`);
      loadTasks();
    } catch (e) {
      console.error(e);
    }
  };

  const handleResume = async (id: string) => {
    try {
      await api.patch(`/tasks/${id}/resume`);
      loadTasks();
    } catch (e) {
      console.error(e);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!submitTask) return;
    setSubmitting(true);
    setSubmitError('');
    try {
      const proofScreenshotUrl = proofImage ? await uploadProofImage(submitTask.id, proofImage) : undefined;
      await api.post(`/tasks/${submitTask.id}/submit`, {
        completedCount: completedCount ? Number(completedCount) : undefined,
        notes: notes || undefined,
        linkUrl: linkUrl || undefined,
        proofScreenshotUrl,
      });
      setSubmitTask(null);
      setCompletedCount(''); setNotes(''); setLinkUrl(''); setProofImage(null);
      loadTasks();
    } catch (err) {
      console.error(err);
      setSubmitError(proofErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'in_progress':
        return { bg: '#dbeafe', color: '#2563eb', label: 'In Progress' };
      case 'paused':
        return { bg: '#fef3c7', color: '#d97706', label: 'Paused' };
      case 'approved':
        return { bg: '#dcfce7', color: '#16a34a', label: 'Approved' };
      case 'submitted':
        return { bg: '#f3e8ff', color: '#9333ea', label: 'Submitted' };
      case 'revision_required':
        return { bg: '#fee2e2', color: '#dc2626', label: 'Revision' };
      default:
        return { bg: '#f1f5f9', color: '#64748b', label: 'Pending' };
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">My Assigned Tasks</h1>
          <p className="page-subtitle">Track task timers, record work units, and submit work for review.</p>
        </div>
      </div>

      <div className="card" style={{ padding: 0 }}>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Task Title</th>
                <th>Category &amp; Sub</th>
                <th>Priority</th>
                <th>Target</th>
                <th>Status</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={6} style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-muted)' }}>Loading tasks...</td></tr>
              ) : tasks.length === 0 ? (
                <tr><td colSpan={6} style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-muted)' }}>No tasks assigned.</td></tr>
              ) : (
                tasks.map(t => {
                  const sb = getStatusBadge(t.status);
                  return (
                    <tr key={t.id}>
                      <td style={{ fontWeight: 600 }}>{t.title}</td>
                      <td>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem', alignItems: 'flex-start' }}>
                          <span style={{ fontWeight: 600, color: '#1e293b' }}>{t.category?.name || 'General'}</span>
                          {t.subCategory && (
                            <span style={{ background: '#eff2fe', color: '#3c50e0', padding: '0.1rem 0.45rem', borderRadius: '5px', fontSize: '0.7rem', fontWeight: 700 }}>
                              {t.subCategory}
                            </span>
                          )}
                        </div>
                      </td>
                      <td><span className={`badge ${t.priority === 'high' ? 'badge-danger' : 'badge-accent'}`}>{t.priority}</span></td>
                      <td>{t.targetCount ? `${t.targetCount} ${t.targetUnit || 'units'}` : '-'}</td>
                      <td>
                        <span style={{
                          background: sb.bg, color: sb.color,
                          padding: '0.25rem 0.5rem', borderRadius: '6px', fontSize: '0.75rem', fontWeight: 800
                        }}>
                          {sb.label}
                        </span>
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        {t.status === 'pending' || t.status === 'revision_required' ? (
                          <button className="btn btn-primary btn-sm" onClick={() => handleStart(t.id)}>
                            <Play size={14} /> Start Task
                          </button>
                        ) : t.status === 'in_progress' ? (
                          <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
                            <button
                              className="btn btn-ghost btn-sm"
                              onClick={() => handlePause(t.id)}
                              style={{ background: '#fef3c7', color: '#d97706', border: '1px solid #fde68a' }}
                            >
                              <Pause size={14} fill="currentColor" /> Pause
                            </button>
                            <button className="btn btn-primary btn-sm" onClick={() => {
                              setSubmitTask(t);
                              setCompletedCount(t.targetCount || '');
                            }}>
                              <Send size={14} /> Submit Work
                            </button>
                          </div>
                        ) : t.status === 'paused' ? (
                          <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
                            <button
                              className="btn btn-primary btn-sm"
                              onClick={() => handleResume(t.id)}
                              style={{ background: '#3c50e0', color: '#ffffff' }}
                            >
                              <Play size={14} fill="currentColor" /> Resume Task
                            </button>
                            <button className="btn btn-primary btn-sm" onClick={() => {
                              setSubmitTask(t);
                              setCompletedCount(t.targetCount || '');
                            }}>
                              <Send size={14} /> Submit Work
                            </button>
                          </div>
                        ) : (
                          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Submitted</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Submit Work Modal */}
      {submitTask && (
        <div
          style={{
            position: 'fixed', inset: 0, zIndex: 9999,
            background: 'rgba(15, 23, 42, 0.65)', backdropFilter: 'blur(10px)',
            display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1.5rem'
          }}
          onClick={() => setSubmitTask(null)}
        >
          <div
            style={{
              width: '100%', maxWidth: '520px', background: '#ffffff',
              borderRadius: '20px', border: '1px solid #e2e8f0',
              boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
              padding: '2rem', position: 'relative'
            }}
            onClick={e => e.stopPropagation()}
          >
            <h2 style={{ fontSize: '1.25rem', fontWeight: 800, color: '#0f172a', marginBottom: '0.5rem' }}>
              Submit Work
            </h2>
            <p style={{ fontSize: '0.8125rem', color: '#64748b', marginBottom: '1.25rem' }}>
              Task: <strong>{submitTask.title}</strong>
            </p>

            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.8125rem', fontWeight: 700, color: '#334155', marginBottom: '0.35rem' }}>
                  Completed Work Unit Count
                </label>
                <input
                  type="number"
                  value={completedCount}
                  onChange={e => setCompletedCount(e.target.value)}
                  placeholder="e.g. 200"
                  style={{
                    width: '100%', padding: '0.65rem 0.85rem',
                    background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '10px',
                    fontSize: '0.875rem', fontWeight: 600, color: '#0f172a', outline: 'none'
                  }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.8125rem', fontWeight: 700, color: '#334155', marginBottom: '0.35rem' }}>
                  Link (Google Sheet / URL)
                </label>
                <input
                  value={linkUrl}
                  onChange={e => setLinkUrl(e.target.value)}
                  placeholder="https://docs.google.com/spreadsheets/..."
                  style={{
                    width: '100%', padding: '0.65rem 0.85rem',
                    background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '10px',
                    fontSize: '0.875rem', fontWeight: 600, color: '#0f172a', outline: 'none'
                  }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.8125rem', fontWeight: 700, color: '#334155', marginBottom: '0.35rem' }}>
                  Image (optional)
                </label>
                <ProofImagePicker file={proofImage} onChange={setProofImage} disabled={submitting} />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.8125rem', fontWeight: 700, color: '#334155', marginBottom: '0.35rem' }}>
                  Notes &amp; Summary
                </label>
                <textarea
                  rows={3}
                  value={notes}
                  onChange={e => setNotes(e.target.value)}
                  placeholder="Describe work performed, details, or highlights..."
                  style={{
                    width: '100%', padding: '0.65rem 0.85rem',
                    background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '10px',
                    fontSize: '0.875rem', fontWeight: 500, color: '#0f172a', outline: 'none', resize: 'none'
                  }}
                />
              </div>

              {submitError && <div role="alert" style={{ fontSize: '0.8125rem', fontWeight: 700, color: '#dc2626' }}>{submitError}</div>}
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '0.5rem' }}>
                <button
                  type="button"
                  onClick={() => setSubmitTask(null)}
                  style={{
                    padding: '0.6rem 1.25rem', borderRadius: '10px', background: '#f8fafc',
                    border: '1px solid #e2e8f0', fontSize: '0.875rem', fontWeight: 700, color: '#475569', cursor: 'pointer'
                  }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  style={{
                    opacity: submitting ? 0.7 : 1,
                    padding: '0.6rem 1.35rem', borderRadius: '10px', background: '#3c50e0',
                    border: 'none', fontSize: '0.875rem', fontWeight: 800, color: '#ffffff',
                    boxShadow: '0 4px 12px rgba(60, 80, 224, 0.25)', cursor: 'pointer'
                  }}
                >
                  {submitting ? 'Submitting...' : 'Submit for Review'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
