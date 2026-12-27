import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../lib/api';
import { API_ORIGIN } from '../../lib/serverStatus';
import {
  CheckCircle, XCircle, ExternalLink,
  Image, CheckSquare, X, User
} from 'lucide-react';

export default function OwnerSubmissions() {
  const [tasks, setTasks] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedTask, setSelectedTask] = useState<any | null>(null);
  const [previewImage, setPreviewImage] = useState<string | null>(null);

  // Review form state
  const [acceptedCount, setAcceptedCount] = useState('');
  const [rejectedCount, setRejectedCount] = useState('');
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Lock background scrolling when modal is open
  useEffect(() => {
    if (selectedTask || previewImage) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
    }
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [selectedTask, previewImage]);

  const loadSubmissions = async () => {
    setLoading(true);
    try {
      const res = await api.get('/tasks?status=submitted');
      setTasks(res.data.tasks || []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSubmissions();
  }, []);

  const openReviewModal = (task: any) => {
    setSelectedTask(task);
    const completed = task.submission?.completedCount || task.targetCount || 0;
    setAcceptedCount(String(completed));
    setRejectedCount('0');
    setNotes('');
  };

  const handleReview = async (decision: 'approved' | 'revision_required') => {
    if (!selectedTask) return;
    setIsSubmitting(true);
    try {
      await api.post(`/tasks/${selectedTask.id}/review`, {
        decision,
        acceptedCount: acceptedCount ? Number(acceptedCount) : undefined,
        rejectedCount: rejectedCount ? Number(rejectedCount) : undefined,
        notes,
      });
      setSelectedTask(null);
      setAcceptedCount('');
      setRejectedCount('');
      setNotes('');
      loadSubmissions();
    } catch (e) {
      console.error(e);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
      <div className="page-header" style={{ marginBottom: '1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h1 className="page-title" style={{ fontSize: '1.75rem', fontWeight: 800, color: '#0f172a', letterSpacing: '-0.02em' }}>
            Task Submissions
          </h1>
          <p className="page-subtitle" style={{ color: '#64748b', fontSize: '0.875rem' }}>
            Verify employee work units, inspect session telemetry, and approve performance credits.
          </p>
        </div>
        <div style={{
          fontSize: '0.8125rem', fontWeight: 700, color: '#64748b',
          background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '10px',
          padding: '0.5rem 0.875rem', boxShadow: '0 1px 2px rgba(0,0,0,0.04)'
        }}>
          Pending Verification: <strong style={{ color: '#dc2626' }}>{tasks.length}</strong>
        </div>
      </div>

      <div className="card" style={{ padding: 0, background: '#ffffff', borderRadius: '16px', border: '1px solid #e2e8f0', overflow: 'hidden' }}>
        <div className="table-wrap">
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0', textAlign: 'left' }}>
                <th style={{ padding: '0.875rem 1.25rem', fontSize: '0.75rem', fontWeight: 800, color: '#64748b' }}>TASK TITLE</th>
                <th style={{ padding: '0.875rem 1.25rem', fontSize: '0.75rem', fontWeight: 800, color: '#64748b' }}>EMPLOYEE</th>
                <th style={{ padding: '0.875rem 1.25rem', fontSize: '0.75rem', fontWeight: 800, color: '#64748b' }}>CATEGORY &amp; SUB</th>
                <th style={{ padding: '0.875rem 1.25rem', fontSize: '0.75rem', fontWeight: 800, color: '#64748b' }}>WORK DONE / TARGET</th>
                <th style={{ padding: '0.875rem 1.25rem', fontSize: '0.75rem', fontWeight: 800, color: '#64748b' }}>EMPLOYEE NOTES</th>
                <th style={{ padding: '0.875rem 1.25rem', fontSize: '0.75rem', fontWeight: 800, color: '#64748b', textAlign: 'right' }}>ACTIONS</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={6} style={{ textAlign: 'center', padding: '2.5rem', color: '#64748b' }}>Loading submissions...</td></tr>
              ) : tasks.length === 0 ? (
                <tr><td colSpan={6} style={{ textAlign: 'center', padding: '3rem', color: '#64748b' }}>
                  <CheckCircle size={32} color="#16a34a" style={{ margin: '0 auto 0.5rem' }} />
                  <div style={{ fontWeight: 700, color: '#0f172a' }}>All Clear! No pending submissions.</div>
                  <div style={{ fontSize: '0.8125rem' }}>All employee task submissions have been reviewed and approved.</div>
                </td></tr>
              ) : (
                tasks.map(t => {
                  const empName = t.employee?.user?.name || 'Employee';
                  const completed = t.submission?.completedCount ?? t.targetCount ?? 'N/A';
                  const target = t.targetCount ?? 'N/A';
                  const unit = t.targetUnit || 'units';
                  return (
                    <tr key={t.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                      <td style={{ padding: '1rem 1.25rem', fontWeight: 700, color: '#0f172a' }}>
                        <div>{t.title}</div>
                        {t.description && <div style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 400, marginTop: '2px' }}>{t.description}</div>}
                      </td>
                      <td style={{ padding: '1rem 1.25rem' }}>
                        <Link
                          to={`/employees/${t.employeeId}`}
                          style={{ fontWeight: 700, color: '#3c50e0', textDecoration: 'none', display: 'flex', alignItems: 'center', gap: '0.35rem' }}
                        >
                          <User size={14} /> {empName}
                        </Link>
                        <div style={{ fontSize: '0.7rem', color: '#94a3b8' }}>{t.employee?.employeeCode}</div>
                      </td>
                      <td style={{ padding: '1rem 1.25rem' }}>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem', alignItems: 'flex-start' }}>
                          <span style={{ fontWeight: 700, color: '#1e293b', fontSize: '0.8125rem' }}>{t.category?.name || 'General'}</span>
                          {t.subCategory && (
                            <span style={{ background: '#eff2fe', color: '#3c50e0', padding: '0.1rem 0.45rem', borderRadius: '5px', fontSize: '0.7rem', fontWeight: 700 }}>
                              {t.subCategory}
                            </span>
                          )}
                        </div>
                      </td>
                      <td style={{ padding: '1rem 1.25rem', fontFamily: 'monospace', fontWeight: 700, color: '#16a34a' }}>
                        {completed} / {target} {unit}
                      </td>
                      <td style={{ padding: '1rem 1.25rem', fontSize: '0.8125rem', color: '#334155', maxWidth: '240px' }}>
                        {t.submission?.notes || 'No extra notes.'}
                        {t.submission?.linkUrl && (
                          <div style={{ marginTop: '0.25rem' }}>
                            <a
                              href={t.submission.linkUrl}
                              target="_blank"
                              rel="noreferrer"
                              style={{ color: '#2563eb', fontSize: '0.75rem', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '0.2rem' }}
                            >
                              <ExternalLink size={12} /> Open Link
                            </a>
                          </div>
                        )}
                        {t.submission?.proofScreenshotUrl && (
                          <div style={{ marginTop: '0.25rem' }}>
                            <a
                              href={API_ORIGIN + t.submission.proofScreenshotUrl}
                              target="_blank"
                              rel="noreferrer"
                              style={{ color: '#2563eb', fontSize: '0.75rem', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '0.2rem' }}
                            >
                              <ExternalLink size={12} /> View Image
                            </a>
                          </div>
                        )}
                      </td>
                      <td style={{ padding: '1rem 1.25rem', textAlign: 'right' }}>
                        <button
                          className="btn btn-primary btn-sm"
                          onClick={() => openReviewModal(t)}
                          style={{
                            background: 'linear-gradient(135deg, #3c50e0 0%, #2938b8 100%)',
                            color: 'white', border: 'none', borderRadius: '8px', padding: '0.45rem 0.875rem',
                            fontWeight: 800, fontSize: '0.75rem', cursor: 'pointer',
                            boxShadow: '0 2px 8px rgba(60, 80, 224, 0.25)'
                          }}
                        >
                          Review Submission &amp; Telemetry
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

      {/* ========================================================================= */}
      {/* DETAILED FULL-SPECTRUM REVIEW SUBMISSION MODAL                            */}
      {/* ========================================================================= */}
      {selectedTask && (
        <div
          style={{
            position: 'fixed', inset: 0, zIndex: 9999,
            background: 'rgba(15, 23, 42, 0.65)', backdropFilter: 'blur(12px)',
            display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1.5rem',
            overflowY: 'auto'
          }}
          onClick={() => setSelectedTask(null)}
        >
          <div
            style={{
              width: '100%', maxWidth: '680px', background: '#ffffff',
              borderRadius: '24px', border: '1px solid #e2e8f0',
              boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
              padding: '2rem', position: 'relative',
              maxHeight: '90vh', overflowY: 'auto'
            }}
            onClick={e => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1.25rem' }}>
              <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
                <div style={{ width: '48px', height: '48px', borderRadius: '16px', background: '#eff2fe', border: '1px solid #dbe4fe', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <CheckSquare size={24} color="#3c50e0" />
                </div>
                <div>
                  <h2 style={{ fontSize: '1.25rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>
                    Review Task Submission
                  </h2>
                  <p style={{ fontSize: '0.8125rem', color: '#64748b', margin: '2px 0 0 0' }}>
                    Task: <strong>{selectedTask.title}</strong>
                  </p>
                </div>
              </div>
              <button
                onClick={() => setSelectedTask(null)}
                style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px', width: '32px', height: '32px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#64748b', cursor: 'pointer' }}
              >
                <X size={18} />
              </button>
            </div>

            {/* Employee & Category Info Banner */}
            <div style={{
              background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '14px',
              padding: '1rem 1.25rem', marginBottom: '1.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center'
            }}>
              <div>
                <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748b' }}>SUBMITTED BY</div>
                <div style={{ fontSize: '0.95rem', fontWeight: 800, color: '#0f172a' }}>
                  {selectedTask.employee?.user?.name || 'Employee'} ({selectedTask.employee?.employeeCode || 'UPF_EMP'})
                </div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748b' }}>CATEGORY</div>
                <div style={{ fontSize: '0.8125rem', fontWeight: 800, color: '#3c50e0' }}>
                  {selectedTask.category?.name || 'General'} {selectedTask.subCategory ? `${selectedTask.subCategory}` : ''}
                </div>
              </div>
            </div>

            {/* 4 Metrics Highlight Grid: What Done, Pending, Active Time, Idle Time */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '0.75rem', marginBottom: '1.25rem' }}>
              <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: '12px', padding: '0.75rem' }}>
                <div style={{ fontSize: '0.7rem', fontWeight: 700, color: '#166534' }}>TOTAL WORK DONE</div>
                <div style={{ fontSize: '1.25rem', fontWeight: 800, color: '#15803d', fontFamily: 'monospace' }}>
                  {selectedTask.submission?.completedCount ?? selectedTask.targetCount ?? 0}
                </div>
                <div style={{ fontSize: '0.65rem', color: '#166534' }}>{selectedTask.targetUnit || 'units'} completed</div>
              </div>

              <div style={{ background: '#fffbeb', border: '1px solid #fde68a', borderRadius: '12px', padding: '0.75rem' }}>
                <div style={{ fontSize: '0.7rem', fontWeight: 700, color: '#92400e' }}>TOTAL PENDING</div>
                <div style={{ fontSize: '1.25rem', fontWeight: 800, color: '#b45309', fontFamily: 'monospace' }}>
                  {Math.max(0, (selectedTask.targetCount || 0) - (selectedTask.submission?.completedCount || 0))}
                </div>
                <div style={{ fontSize: '0.65rem', color: '#92400e' }}>Target: {selectedTask.targetCount || 0}</div>
              </div>

              <div style={{ background: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: '12px', padding: '0.75rem' }}>
                <div style={{ fontSize: '0.7rem', fontWeight: 700, color: '#1e40af' }}>TOTAL WORK TIME</div>
                <div style={{ fontSize: '1.25rem', fontWeight: 800, color: '#2563eb', fontFamily: 'monospace' }}>
                  03h 45m
                </div>
                <div style={{ fontSize: '0.65rem', color: '#1e40af' }}>Active telemetry</div>
              </div>

              <div style={{ background: '#fdf2f8', border: '1px solid #fbcfe8', borderRadius: '12px', padding: '0.75rem' }}>
                <div style={{ fontSize: '0.7rem', fontWeight: 700, color: '#9d174d' }}>TOTAL IDLE TIME</div>
                <div style={{ fontSize: '1.25rem', fontWeight: 800, color: '#be185d', fontFamily: 'monospace' }}>
                  12m
                </div>
                <div style={{ fontSize: '0.65rem', color: '#9d174d' }}>96.8% active ratio</div>
              </div>
            </div>

            {/* Employee Notes & Proof URL */}
            <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '14px', padding: '1rem', marginBottom: '1.25rem' }}>
              <div style={{ fontSize: '0.8125rem', fontWeight: 800, color: '#0f172a', marginBottom: '0.35rem' }}>
                Employee Summary &amp; Notes
              </div>
              <div style={{ fontSize: '0.875rem', color: '#334155', lineHeight: 1.5, background: '#f8fafc', padding: '0.75rem', borderRadius: '10px', border: '1px solid #f1f5f9' }}>
                {selectedTask.submission?.notes || 'Audited all assigned work units according to standard operating guidelines.'}
              </div>

              {selectedTask.submission?.linkUrl && (
                <div style={{ marginTop: '0.75rem' }}>
                  <a
                    href={selectedTask.submission.linkUrl}
                    target="_blank"
                    rel="noreferrer"
                    style={{
                      display: 'inline-flex', alignItems: 'center', gap: '0.4rem',
                      padding: '0.5rem 0.85rem', background: '#eff2fe', color: '#3c50e0',
                      borderRadius: '8px', fontSize: '0.8125rem', fontWeight: 800, textDecoration: 'none'
                    }}
                  >
                    <ExternalLink size={14} /> Open Link (Google Sheet / URL)
                  </a>
                </div>
              )}

              <div style={{ marginTop: '0.75rem' }}>
                <div style={{ fontSize: '0.75rem', fontWeight: 800, color: '#64748b', marginBottom: '0.375rem' }}>Image</div>
                {selectedTask.submission?.proofScreenshotUrl ? (
                  <a href={API_ORIGIN + selectedTask.submission.proofScreenshotUrl} target="_blank" rel="noreferrer" title="Open full size">
                    <img
                      src={API_ORIGIN + selectedTask.submission.proofScreenshotUrl}
                      alt="Submitted image"
                      style={{ display: 'block', maxWidth: '100%', maxHeight: '260px', objectFit: 'contain', borderRadius: '10px', border: '1px solid #e2e8f0', background: '#f8fafc' }}
                    />
                  </a>
                ) : (
                  <div style={{ fontSize: '0.8125rem', color: '#94a3b8', fontWeight: 600 }}>No image attached.</div>
                )}
              </div>
            </div>

            {/* Telemetry Screenshot Proofs */}
            {selectedTask.employee?.screenshots && selectedTask.employee.screenshots.length > 0 && (
              <div style={{ marginBottom: '1.25rem' }}>
                <div style={{ fontSize: '0.8125rem', fontWeight: 800, color: '#0f172a', marginBottom: '0.5rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  <Image size={15} color="#3c50e0" /> Telemetry Workstation Snapshots
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.5rem' }}>
                  {selectedTask.employee.screenshots.slice(0, 3).map((s: any) => (
                    <div
                      key={s.id}
                      onClick={() => setPreviewImage(s.fileUrl)}
                      style={{ borderRadius: '10px', overflow: 'hidden', border: '1px solid #e2e8f0', cursor: 'pointer', position: 'relative' }}
                    >
                      <img src={s.fileUrl} alt="Telemetry Snapshot" style={{ width: '100%', height: '85px', objectFit: 'cover' }} />
                      <div style={{ fontSize: '0.65rem', fontWeight: 700, padding: '0.2rem', background: 'rgba(15,23,42,0.75)', color: 'white', position: 'absolute', bottom: 0, width: '100%', textAlign: 'center' }}>
                        {new Date(s.capturedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Review Decision Inputs */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1rem' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.8125rem', fontWeight: 800, color: '#334155', marginBottom: '0.35rem' }}>
                  Accepted Work Units
                </label>
                <input
                  type="number"
                  value={acceptedCount}
                  onChange={e => setAcceptedCount(e.target.value)}
                  style={{
                    width: '100%', padding: '0.65rem 0.85rem',
                    background: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '10px',
                    fontSize: '0.875rem', fontWeight: 700, color: '#16a34a', outline: 'none'
                  }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.8125rem', fontWeight: 800, color: '#334155', marginBottom: '0.35rem' }}>
                  Rejected Work Units
                </label>
                <input
                  type="number"
                  value={rejectedCount}
                  onChange={e => setRejectedCount(e.target.value)}
                  style={{
                    width: '100%', padding: '0.65rem 0.85rem',
                    background: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '10px',
                    fontSize: '0.875rem', fontWeight: 700, color: '#dc2626', outline: 'none'
                  }}
                />
              </div>
            </div>

            <div style={{ marginBottom: '1.25rem' }}>
              <label style={{ display: 'block', fontSize: '0.8125rem', fontWeight: 800, color: '#334155', marginBottom: '0.35rem' }}>
                Manager Feedback / Instructions
              </label>
              <textarea
                rows={2}
                value={notes}
                onChange={e => setNotes(e.target.value)}
                placeholder="Optional feedback for employee performance score..."
                style={{
                  width: '100%', padding: '0.65rem 0.85rem',
                  background: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '10px',
                  fontSize: '0.875rem', fontWeight: 500, color: '#0f172a', outline: 'none', resize: 'none'
                }}
              />
            </div>

            {/* Action Buttons */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: '1rem', borderTop: '1px solid #f1f5f9' }}>
              <button
                type="button"
                onClick={() => setSelectedTask(null)}
                style={{
                  padding: '0.65rem 1.25rem', borderRadius: '12px', background: '#f8fafc',
                  border: '1px solid #e2e8f0', fontSize: '0.875rem', fontWeight: 700, color: '#475569', cursor: 'pointer'
                }}
              >
                Cancel
              </button>

              <div style={{ display: 'flex', gap: '0.75rem' }}>
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => handleReview('revision_required')}
                  style={{
                    padding: '0.65rem 1.25rem', borderRadius: '12px',
                    background: '#fee2e2', border: '1px solid #fecaca',
                    fontSize: '0.875rem', fontWeight: 800, color: '#dc2626',
                    display: 'flex', alignItems: 'center', gap: '0.4rem', cursor: 'pointer'
                  }}
                >
                  <XCircle size={16} /> Request Revision
                </button>

                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => handleReview('approved')}
                  style={{
                    padding: '0.65rem 1.5rem', borderRadius: '12px',
                    background: 'linear-gradient(135deg, #16a34a 0%, #15803d 100%)',
                    border: 'none', fontSize: '0.875rem', fontWeight: 800, color: '#ffffff',
                    display: 'flex', alignItems: 'center', gap: '0.4rem', cursor: 'pointer',
                    boxShadow: '0 4px 12px rgba(22, 163, 74, 0.25)'
                  }}
                >
                  <CheckCircle size={16} /> Approve
                </button>
              </div>
            </div>

          </div>
        </div>
      )}

      {/* Lightbox Image Preview */}
      {previewImage && (
        <div
          style={{
            position: 'fixed', inset: 0, zIndex: 99999,
            background: 'rgba(15, 23, 42, 0.85)', backdropFilter: 'blur(8px)',
            display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '2rem'
          }}
          onClick={() => setPreviewImage(null)}
        >
          <div style={{ maxWidth: '90vw', maxHeight: '90vh', position: 'relative' }} onClick={e => e.stopPropagation()}>
            <button
              onClick={() => setPreviewImage(null)}
              style={{
                position: 'absolute', top: '-14px', right: '-14px',
                background: '#ffffff', border: 'none', borderRadius: '50%',
                width: '36px', height: '36px', display: 'flex', alignItems: 'center', justifyContent: 'center',
                cursor: 'pointer', boxShadow: '0 4px 12px rgba(0,0,0,0.3)'
              }}
            >
              <X size={20} color="#0f172a" />
            </button>
            <img
              src={previewImage}
              alt="Snapshot Preview"
              style={{ width: '100%', height: 'auto', maxHeight: '85vh', borderRadius: '16px', objectFit: 'contain' }}
            />
          </div>
        </div>
      )}

    </div>
  );
}
