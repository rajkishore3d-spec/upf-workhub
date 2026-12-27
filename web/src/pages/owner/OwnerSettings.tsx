import React, { useState, useEffect } from 'react';
import { api } from '../../lib/api';
import CustomDropdown from '../../components/CustomDropdown';
import { Save, Download, Monitor, ShieldCheck } from 'lucide-react';

export default function OwnerSettings() {
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    async function load() {
      try {
        const res = await api.get('/settings');
        setSettings(res.data.settings);
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  const handleChange = (key: string, val: string) => {
    setSettings(prev => ({ ...prev, [key]: val }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true); setMsg('');
    try {
      await api.patch('/settings', settings);
      setMsg('Settings updated successfully.');
    } catch {
      setMsg('Failed to update settings.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div style={{ color: 'var(--text-muted)' }}>Loading system configuration...</div>;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">System Settings</h1>
          <p className="page-subtitle">Configure tracking parameters, screenshot intervals, and performance weights.</p>
        </div>
      </div>

      {/* Production Testing Download Card */}
      <div className="card" style={{ marginBottom: '1.5rem', background: 'linear-gradient(90deg, #1e1b4b 0%, var(--bg-surface) 100%)', border: '1px solid rgba(99,102,241,0.3)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
            <div style={{ background: 'rgba(99,102,241,0.15)', padding: '0.75rem', borderRadius: '0.5rem' }}>
              <ShieldCheck size={28} color="#818cf8" />
            </div>
            <div>
              <h3 style={{ fontSize: '1rem', fontWeight: 800, color: 'white' }}>Standalone Windows Agent (UPF_Agent.exe)</h3>
              <p style={{ fontSize: '0.8125rem', color: '#94a3b8', marginTop: '0.25rem' }}>
                Download `UPF_Agent.exe` binary for production deployment on employee Windows workstations.
              </p>
            </div>
          </div>
          <div style={{ display: 'flex', gap: '0.75rem' }}>
            <a href="/agent-app" target="_blank" className="btn btn-ghost btn-sm" style={{ color: '#818cf8' }}>
              <Monitor size={14} /> Open Desktop UI Simulator
            </a>
            <a href="http://localhost:3001/api/agent/download-exe" download="UPF_Agent.exe" className="btn btn-primary" style={{ background: '#10b981', borderColor: '#059669', fontWeight: 800 }}>
              <Download size={16} /> Download UPF_Agent.exe
            </a>
          </div>
        </div>
      </div>

      <form onSubmit={handleSave} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '1.5rem' }}>
        {/* Tracking Configuration */}
        <div className="card">
          <h3 style={{ fontSize: '1rem', fontWeight: 700, marginBottom: '1.25rem' }}>Agent & Tracking Controls</h3>
          
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div className="form-group">
              <label className="form-label">Idle Threshold (Minutes)</label>
              <input
                className="form-input"
                type="number"
                value={settings['idle_threshold_minutes'] || '5'}
                onChange={e => handleChange('idle_threshold_minutes', e.target.value)}
              />
            </div>

            <div className="form-group">
              <label className="form-label">Screenshot Capture Interval</label>
              <CustomDropdown
                width="100%"
                value={settings['screenshot_interval_minutes'] || '30'}
                onChange={v => handleChange('screenshot_interval_minutes', v)}
                options={[
                  { value: '15', label: '15 Minutes' },
                  { value: '30', label: '30 Minutes (Default)' },
                  { value: '60', label: '60 Minutes' },
                ]}
              />
            </div>

            <div className="form-group">
              <label className="form-label">Screenshot Retention (Days)</label>
              <CustomDropdown
                width="100%"
                value={settings['screenshot_retention_days'] || '30'}
                onChange={v => handleChange('screenshot_retention_days', v)}
                options={[
                  { value: '7', label: '7 Days' },
                  { value: '30', label: '30 Days' },
                  { value: '60', label: '60 Days' },
                ]}
              />
            </div>
          </div>
        </div>

        {/* Performance Score Weights */}
        <div className="card">
          <h3 style={{ fontSize: '1rem', fontWeight: 700, marginBottom: '1.25rem' }}>Performance Score Weights (PRD §22)</h3>
          
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div className="form-group">
              <label className="form-label">Output / Completed Work Weight (Default: 0.35)</label>
              <input
                className="form-input"
                type="number" step="0.05"
                value={settings['performance_weight_output'] || '0.35'}
                onChange={e => handleChange('performance_weight_output', e.target.value)}
              />
            </div>

            <div className="form-group">
              <label className="form-label">Quality / Accuracy Weight (Default: 0.25)</label>
              <input
                className="form-input"
                type="number" step="0.05"
                value={settings['performance_weight_quality'] || '0.25'}
                onChange={e => handleChange('performance_weight_quality', e.target.value)}
              />
            </div>

            <div className="form-group">
              <label className="form-label">On-Time Completion Weight (Default: 0.15)</label>
              <input
                className="form-input"
                type="number" step="0.05"
                value={settings['performance_weight_ontime'] || '0.15'}
                onChange={e => handleChange('performance_weight_ontime', e.target.value)}
              />
            </div>

            <div className="form-group">
              <label className="form-label">Attendance / Reliability Weight (Default: 0.10)</label>
              <input
                className="form-input"
                type="number" step="0.05"
                value={settings['performance_weight_attendance'] || '0.10'}
                onChange={e => handleChange('performance_weight_attendance', e.target.value)}
              />
            </div>

            <div className="form-group">
              <label className="form-label">Manager Quality Rating Weight (Default: 0.15)</label>
              <input
                className="form-input"
                type="number" step="0.05"
                value={settings['performance_weight_manager'] || '0.15'}
                onChange={e => handleChange('performance_weight_manager', e.target.value)}
              />
            </div>
          </div>
        </div>

        <div style={{ gridColumn: '1 / -1', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          {msg && <div style={{ color: msg.includes('success') ? 'var(--success)' : 'var(--danger)' }}>{msg}</div>}
          <button type="submit" className="btn btn-primary btn-lg" disabled={saving}>
            <Save size={18} /> {saving ? 'Saving...' : 'Save System Settings'}
          </button>
        </div>
      </form>
    </div>
  );
}
