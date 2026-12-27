import { Calendar, Clock, X } from 'lucide-react';

interface DateTimePickerProps {
  value: string;
  onChange: (val: string) => void;
  label?: string;
  required?: boolean;
}

export default function DateTimePicker({
  value,
  onChange,
  label = 'Target Completion Deadline',
  required = false,
}: DateTimePickerProps) {
  // Format quick preset date string in YYYY-MM-DDTHH:mm format
  const setPreset = (daysFromNow: number, hour: number = 18, minute: number = 0) => {
    const d = new Date();
    d.setDate(d.getDate() + daysFromNow);
    d.setHours(hour, minute, 0, 0);
    const pad = (n: number) => String(n).padStart(2, '0');
    const formatted = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
    onChange(formatted);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <label style={{ fontSize: '0.8125rem', fontWeight: 800, color: '#334155', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
          <Calendar size={15} color="#3c50e0" /> {label} {required && '*'}
        </label>
        {value && (
          <button
            type="button"
            onClick={() => onChange('')}
            style={{
              background: 'transparent',
              border: 'none',
              color: '#64748b',
              fontSize: '0.75rem',
              fontWeight: 600,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '0.2rem',
            }}
          >
            <X size={12} /> Clear
          </button>
        )}
      </div>

      {/* Styled Input Container */}
      <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
        <div style={{ position: 'absolute', left: '12px', pointerEvents: 'none', color: '#3c50e0', display: 'flex', alignItems: 'center' }}>
          <Clock size={16} />
        </div>
        <input
          type="datetime-local"
          required={required}
          value={value}
          onChange={e => onChange(e.target.value)}
          style={{
            width: '100%',
            padding: '0.65rem 0.875rem 0.65rem 2.4rem',
            background: '#ffffff',
            border: '1px solid #e2e8f0',
            borderRadius: '12px',
            fontSize: '0.875rem',
            fontWeight: 600,
            color: value ? '#1c2434' : '#94a3b8',
            outline: 'none',
            cursor: 'pointer',
            boxShadow: '0 1px 2px rgba(0,0,0,0.04)',
            transition: 'all 0.15s ease',
            fontFamily: "'Plus Jakarta Sans', sans-serif",
          }}
          onFocus={e => {
            e.currentTarget.style.borderColor = '#3c50e0';
            e.currentTarget.style.boxShadow = '0 0 0 3px rgba(60, 80, 224, 0.12)';
          }}
          onBlur={e => {
            e.currentTarget.style.borderColor = '#e2e8f0';
            e.currentTarget.style.boxShadow = '0 1px 2px rgba(0,0,0,0.04)';
          }}
        />
      </div>

      {/* Quick Preset Shortcuts */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.375rem', marginTop: '0.125rem' }}>
        <button
          type="button"
          onClick={() => setPreset(0, 18, 0)}
          style={{
            padding: '0.25rem 0.6rem',
            background: '#f8fafc',
            border: '1px solid #e2e8f0',
            borderRadius: '8px',
            fontSize: '0.725rem',
            fontWeight: 700,
            color: '#475569',
            cursor: 'pointer',
            transition: 'all 0.12s ease',
          }}
          onMouseEnter={e => {
            (e.currentTarget as HTMLElement).style.background = '#eff2fe';
            (e.currentTarget as HTMLElement).style.color = '#3c50e0';
            (e.currentTarget as HTMLElement).style.borderColor = '#dbe4fe';
          }}
          onMouseLeave={e => {
            (e.currentTarget as HTMLElement).style.background = '#f8fafc';
            (e.currentTarget as HTMLElement).style.color = '#475569';
            (e.currentTarget as HTMLElement).style.borderColor = '#e2e8f0';
          }}
        >
          Today 6 PM
        </button>

        <button
          type="button"
          onClick={() => setPreset(1, 18, 0)}
          style={{
            padding: '0.25rem 0.6rem',
            background: '#f8fafc',
            border: '1px solid #e2e8f0',
            borderRadius: '8px',
            fontSize: '0.725rem',
            fontWeight: 700,
            color: '#475569',
            cursor: 'pointer',
            transition: 'all 0.12s ease',
          }}
          onMouseEnter={e => {
            (e.currentTarget as HTMLElement).style.background = '#eff2fe';
            (e.currentTarget as HTMLElement).style.color = '#3c50e0';
            (e.currentTarget as HTMLElement).style.borderColor = '#dbe4fe';
          }}
          onMouseLeave={e => {
            (e.currentTarget as HTMLElement).style.background = '#f8fafc';
            (e.currentTarget as HTMLElement).style.color = '#475569';
            (e.currentTarget as HTMLElement).style.borderColor = '#e2e8f0';
          }}
        >
          Tomorrow 6 PM
        </button>

        <button
          type="button"
          onClick={() => setPreset(2, 18, 0)}
          style={{
            padding: '0.25rem 0.6rem',
            background: '#f8fafc',
            border: '1px solid #e2e8f0',
            borderRadius: '8px',
            fontSize: '0.725rem',
            fontWeight: 700,
            color: '#475569',
            cursor: 'pointer',
            transition: 'all 0.12s ease',
          }}
          onMouseEnter={e => {
            (e.currentTarget as HTMLElement).style.background = '#eff2fe';
            (e.currentTarget as HTMLElement).style.color = '#3c50e0';
            (e.currentTarget as HTMLElement).style.borderColor = '#dbe4fe';
          }}
          onMouseLeave={e => {
            (e.currentTarget as HTMLElement).style.background = '#f8fafc';
            (e.currentTarget as HTMLElement).style.color = '#475569';
            (e.currentTarget as HTMLElement).style.borderColor = '#e2e8f0';
          }}
        >
          +2 Days
        </button>
      </div>
    </div>
  );
}
