import React, { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { Shield, User, Lock, Eye, EyeOff, Info, HelpCircle, Laptop, CheckSquare, Activity } from 'lucide-react';

export default function LoginPage() {
  const { login } = useAuth();
  const [pin, setPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [isEmployeeMode, setIsEmployeeMode] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleModeToggle = (isEmp: boolean) => {
    setIsEmployeeMode(isEmp);
    setPin(''); // never prefill a PIN
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pin || loading) return;
    setLoading(true);
    setError('');
    try {
      await login(pin);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Invalid PIN. Please check your PIN and try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{
      minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center',
      background: 'linear-gradient(135deg, #dbeafe 0%, #eff6ff 50%, #ffffff 100%)',
      padding: '2rem', fontFamily: "'Plus Jakarta Sans', sans-serif"
    }}>
      {/* Outer Shell Container */}
      <div style={{
        width: '100%', maxWidth: '1180px', minHeight: '740px',
        background: '#ffffff', borderRadius: '32px',
        boxShadow: '0 25px 60px -15px rgba(37, 99, 235, 0.15)',
        display: 'flex', overflow: 'hidden', border: '1px solid #dbeafe'
      }}>
        {/* ========================================================================= */}
        {/* LEFT COLUMN: OFFICIAL UPF LOGO & FEATURE CARDS (42% WIDTH)               */}
        {/* ========================================================================= */}
        <div style={{
          width: '42%', background: 'linear-gradient(180deg, #eff6ff 0%, #dbeafe 100%)',
          padding: '3rem 2.5rem', display: 'flex', flexDirection: 'column',
          borderRight: '1px solid #dbeafe'
        }}>
          {/* Official UPF Logo */}
          <div style={{ marginBottom: '2.25rem' }}>
            <img
              src="./upf-logo.png"
              alt="UPF - Unique Phone Farm"
              style={{ height: '90px', maxWidth: '240px', objectFit: 'contain', display: 'block' }}
            />
          </div>

          {/* Hero Headlines */}
          <h1 style={{ fontSize: '2rem', fontWeight: 800, color: '#0f172a', lineHeight: 1.25, marginBottom: '0.75rem' }}>
            Work Smarter.<br />Perform Better.
          </h1>
          <p style={{ fontSize: '0.875rem', color: '#475569', lineHeight: 1.6, marginBottom: '2rem' }}>
            UPF WorkHub helps your team stay focused, track productivity, and achieve more every day.
          </p>

          {/* 4 Feature Cards */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.875rem', flex: 1 }}>
            <div style={{ background: '#ffffff', padding: '0.875rem 1.125rem', borderRadius: '16px', display: 'flex', alignItems: 'center', gap: '1rem', boxShadow: '0 4px 12px rgba(0,0,0,0.03)' }}>
              <div style={{ width: '38px', height: '38px', borderRadius: '10px', background: '#dbeafe', color: '#1d4ed8', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <Shield size={20} />
              </div>
              <div>
                <div style={{ fontSize: '0.875rem', fontWeight: 700, color: '#0f172a' }}>Secure & Trusted</div>
                <div style={{ fontSize: '0.75rem', color: '#64748b' }}>Enterprise-grade security with encrypted data and role-based access.</div>
              </div>
            </div>

            <div style={{ background: '#ffffff', padding: '0.875rem 1.125rem', borderRadius: '16px', display: 'flex', alignItems: 'center', gap: '1rem', boxShadow: '0 4px 12px rgba(0,0,0,0.03)' }}>
              <div style={{ width: '38px', height: '38px', borderRadius: '10px', background: '#dbeafe', color: '#1d4ed8', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <Laptop size={20} />
              </div>
              <div>
                <div style={{ fontSize: '0.875rem', fontWeight: 700, color: '#0f172a' }}>Work Tracking</div>
                <div style={{ fontSize: '0.75rem', color: '#64748b' }}>Tracks active time, tasks, and work activity only during employee work sessions.</div>
              </div>
            </div>

            <div style={{ background: '#ffffff', padding: '0.875rem 1.125rem', borderRadius: '16px', display: 'flex', alignItems: 'center', gap: '1rem', boxShadow: '0 4px 12px rgba(0,0,0,0.03)' }}>
              <div style={{ width: '38px', height: '38px', borderRadius: '10px', background: '#dbeafe', color: '#1d4ed8', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <CheckSquare size={20} />
              </div>
              <div>
                <div style={{ fontSize: '0.875rem', fontWeight: 700, color: '#0f172a' }}>Task Management</div>
                <div style={{ fontSize: '0.75rem', color: '#64748b' }}>Assign tasks, set targets, review work, and measure performance.</div>
              </div>
            </div>

            <div style={{ background: '#ffffff', padding: '0.875rem 1.125rem', borderRadius: '16px', display: 'flex', alignItems: 'center', gap: '1rem', boxShadow: '0 4px 12px rgba(0,0,0,0.03)' }}>
              <div style={{ width: '38px', height: '38px', borderRadius: '10px', background: '#dbeafe', color: '#1d4ed8', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <Activity size={20} />
              </div>
              <div>
                <div style={{ fontSize: '0.875rem', fontWeight: 700, color: '#0f172a' }}>Performance Insights</div>
                <div style={{ fontSize: '0.75rem', color: '#64748b' }}>Detailed reports and analytics to help you make better decisions.</div>
              </div>
            </div>
          </div>
        </div>

        {/* ========================================================================= */}
        {/* RIGHT COLUMN: LOGIN FORM & MODE SELECTOR CARDS (58% WIDTH)                */}
        {/* ========================================================================= */}
        <div style={{ width: '58%', padding: '3.5rem 3.5rem 2rem 3.5rem', display: 'flex', flexDirection: 'column' }}>
          
          {/* Top Right Online Badge */}
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '1.5rem' }}>
            <div style={{
              display: 'inline-flex', alignItems: 'center', gap: '0.5rem',
              padding: '0.35rem 0.85rem', borderRadius: '999px',
              background: '#dcfce7', border: '1px solid #abf7c6',
              fontSize: '0.8125rem', fontWeight: 700, color: '#15803d'
            }}>
              <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#16a34a' }} />
              Agent Status: Online
            </div>
          </div>

          {/* Form Header */}
          <h2 style={{ fontSize: '2.25rem', fontWeight: 800, color: '#0f172a', marginBottom: '0.35rem' }}>
            Welcome back!
          </h2>
          <p style={{ fontSize: '0.925rem', color: '#64748b', marginBottom: '2rem' }}>
            Please enter your PIN to continue
          </p>

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', flex: 1 }}>
            {/* Enter PIN Input Box */}
            <div className="form-group">
              <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.875rem', textTransform: 'none', color: '#1e293b' }}>
                <Lock size={16} /> Enter your PIN
              </label>
              <div style={{ position: 'relative' }}>
                <input
                  type={showPin ? 'text' : 'password'}
                  value={pin}
                  onChange={e => setPin(e.target.value)}
                  placeholder="Enter 4-8 digit PIN"
                  className="form-input"
                  style={{
                    padding: '0.875rem 3rem 0.875rem 1.25rem',
                    fontSize: '1rem', borderRadius: '12px', background: '#ffffff',
                    border: '1.5px solid #cbd5e1', color: '#0f172a'
                  }}
                />
                <button
                  type="button"
                  onClick={() => setShowPin(!showPin)}
                  style={{
                    position: 'absolute', right: '1rem', top: '50%', transform: 'translateY(-50%)',
                    background: 'none', border: 'none', color: '#64748b', cursor: 'pointer'
                  }}
                >
                  {showPin ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            {/* Login Mode Selector Cards ("Login as") */}
            <div>
              <div style={{ fontSize: '0.875rem', fontWeight: 700, color: '#1e293b', marginBottom: '0.75rem' }}>
                Login as
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.25rem' }}>
                {/* Employee Mode Card (Selected) */}
                <div
                  onClick={() => handleModeToggle(true)}
                  style={{
                    border: isEmployeeMode ? '2px solid #2563eb' : '1px solid #e2e8f0',
                    background: isEmployeeMode ? '#eff6ff' : '#f8fafc',
                    borderRadius: '16px', padding: '1.25rem', cursor: 'pointer',
                    transition: 'all 0.2s ease', position: 'relative'
                  }}
                >
                  <div style={{ width: '42px', height: '42px', borderRadius: '50%', background: isEmployeeMode ? '#dbeafe' : '#e2e8f0', color: isEmployeeMode ? '#1d4ed8' : '#64748b', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '0.75rem' }}>
                    <User size={22} />
                  </div>
                  <div style={{ fontSize: '0.95rem', fontWeight: 800, color: isEmployeeMode ? '#1d4ed8' : '#1e293b', marginBottom: '0.25rem' }}>
                    Employee Mode
                  </div>
                  <div style={{ fontSize: '0.75rem', color: isEmployeeMode ? '#2563eb' : '#64748b', fontWeight: 700, marginBottom: '0.5rem' }}>
                    (Tracking ON)
                  </div>
                  <div style={{ fontSize: '0.75rem', color: '#64748b', lineHeight: 1.4 }}>
                    Login as employee to start your work session.
                  </div>
                </div>

                {/* Owner/Admin Mode Card */}
                <div
                  onClick={() => handleModeToggle(false)}
                  style={{
                    border: !isEmployeeMode ? '2px solid #2563eb' : '1px solid #e2e8f0',
                    background: !isEmployeeMode ? '#eff6ff' : '#f8fafc',
                    borderRadius: '16px', padding: '1.25rem', cursor: 'pointer',
                    transition: 'all 0.2s ease'
                  }}
                >
                  <div style={{ width: '42px', height: '42px', borderRadius: '50%', background: !isEmployeeMode ? '#dbeafe' : '#e2e8f0', color: !isEmployeeMode ? '#1d4ed8' : '#64748b', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '0.75rem' }}>
                    <Shield size={22} />
                  </div>
                  <div style={{ fontSize: '0.95rem', fontWeight: 800, color: !isEmployeeMode ? '#1d4ed8' : '#1e293b', marginBottom: '0.25rem' }}>
                    Owner/Admin Mode
                  </div>
                  <div style={{ fontSize: '0.75rem', color: !isEmployeeMode ? '#2563eb' : '#64748b', fontWeight: 700, marginBottom: '0.5rem' }}>
                    (Tracking OFF)
                  </div>
                  <div style={{ fontSize: '0.75rem', color: '#64748b', lineHeight: 1.4 }}>
                    Login as owner/admin. Tracking will be disabled.
                  </div>
                </div>
              </div>
            </div>

            {error && (
              <div style={{ padding: '0.75rem 1rem', borderRadius: '12px', background: '#fee2e2', color: '#dc2626', fontSize: '0.8125rem', fontWeight: 600 }}>
                {error}
              </div>
            )}

            {/* Login Action Button */}
            <button
              type="submit"
              disabled={loading}
              style={{
                width: '100%', padding: '0.925rem', borderRadius: '12px',
                background: 'linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%)',
                color: 'white', fontWeight: 800, fontSize: '1rem', border: 'none',
                cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem',
                boxShadow: '0 8px 20px rgba(37, 99, 235, 0.35)', transition: 'all 0.2s'
              }}
            >
              <Shield size={18} /> {loading ? 'AUTHENTICATING...' : 'LOGIN'}
            </button>

            {/* Important Notice Callout Box */}
            <div style={{
              background: '#eff6ff', border: '1px solid #dbeafe',
              borderRadius: '14px', padding: '1rem 1.25rem', display: 'flex', gap: '0.75rem', alignItems: 'flex-start'
            }}>
              <Info size={20} color="#1d4ed8" style={{ flexShrink: 0, marginTop: '2px' }} />
              <div>
                <div style={{ fontSize: '0.875rem', fontWeight: 800, color: '#1d4ed8', marginBottom: '0.25rem' }}>
                  Important
                </div>
                <div style={{ fontSize: '0.7875rem', color: '#334155', lineHeight: 1.5 }}>
                  • Use your <strong>Employee PIN</strong> to start tracking your work session.<br />
                  • Owners/Admins: use your <strong>Admin PIN</strong>. Tracking will be disabled.
                </div>
              </div>
            </div>

            {/* Footer Links Bar */}
            <div style={{
              marginTop: 'auto', paddingTop: '1.25rem', borderTop: '1px solid #f1f5f9',
              display: 'flex', justifyContent: 'space-between', alignItems: 'center',
              fontSize: '0.8125rem', color: '#64748b'
            }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', cursor: 'pointer' }}>
                <HelpCircle size={15} /> Need help?
              </span>
              <span style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', cursor: 'pointer' }}>
                <Info size={15} /> System Information
              </span>
              <span style={{ whiteSpace: 'nowrap' }}>UPF WorkHub Agent v1.2.1 by Corvus Studio</span>
            </div>

          </form>

        </div>
      </div>
    </div>
  );
}
