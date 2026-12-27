import React, { useState, useRef, useEffect } from 'react';
import { ChevronDown, Check } from 'lucide-react';

export interface DropdownOption {
  value: string;
  label: string;
  count?: number;
  group?: string;   // optional heading shown above the first option of each group
  badge?: string;
  badgeColor?: string;
  badgeBg?: string;
}

interface CustomDropdownProps {
  value: string;
  onChange: (val: string) => void;
  options: DropdownOption[];
  icon?: React.ReactNode;
  placeholder?: string;
  minWidth?: string;
  width?: string;
  disabled?: boolean;
}

export default function CustomDropdown({
  value,
  onChange,
  options,
  icon,
  placeholder = 'Select option',
  minWidth = '220px',
  width,
  disabled = false,
}: CustomDropdownProps) {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const selectedOption = options.find(o => o.value === value);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    function handleKey(event: KeyboardEvent) {
      if (event.key === 'Escape') setIsOpen(false);
    }
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      document.addEventListener('keydown', handleKey);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [isOpen]);

  return (
    <div
      ref={dropdownRef}
      style={{
        position: 'relative',
        display: width === '100%' ? 'block' : 'inline-block',
        width: width || 'auto',
        minWidth: width === '100%' ? 'unset' : minWidth,
      }}
    >
      {/* Trigger Button */}
      <button
        type="button"
        disabled={disabled}
        onClick={() => !disabled && setIsOpen(!isOpen)}
        style={{
          width: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '0.625rem',
          padding: '0.65rem 0.875rem',
          background: disabled ? '#f8fafc' : '#ffffff',
          border: `1px solid ${isOpen ? '#3c50e0' : '#e2e8f0'}`,
          borderRadius: '12px',
          fontSize: '0.875rem',
          fontWeight: 600,
          color: selectedOption ? '#1c2434' : '#94a3b8',
          cursor: disabled ? 'not-allowed' : 'pointer',
          opacity: disabled ? 0.6 : 1,
          boxShadow: isOpen ? '0 0 0 3px rgba(60, 80, 224, 0.12)' : '0 1px 2px rgba(0,0,0,0.04)',
          transition: 'border-color 0.15s ease, box-shadow 0.15s ease',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', overflow: 'hidden' }}>
          {icon && <span style={{ display: 'flex', alignItems: 'center', color: '#3c50e0' }}>{icon}</span>}
          <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {selectedOption ? selectedOption.label : placeholder}
          </span>
          {selectedOption?.count !== undefined && (
            <span style={{
              background: '#f1f5f9', color: '#64748b',
              fontSize: '0.7rem', fontWeight: 700, padding: '0.1rem 0.4rem', borderRadius: '6px'
            }}>
              {selectedOption.count}
            </span>
          )}
          {selectedOption?.badge && (
            <span style={{
              background: selectedOption.badgeBg || '#eff6ff',
              color: selectedOption.badgeColor || '#2563eb',
              fontSize: '0.6875rem', fontWeight: 800, padding: '0.1rem 0.4rem', borderRadius: '6px'
            }}>
              {selectedOption.badge}
            </span>
          )}
        </div>
        <ChevronDown
          size={15}
          style={{
            color: '#64748b',
            transform: isOpen ? 'rotate(180deg)' : 'rotate(0deg)',
            transition: 'transform 0.2s ease',
            flexShrink: 0,
          }}
        />
      </button>

      {/* Dropdown Menu Panel */}
      {isOpen && !disabled && (
        <div
          style={{
            position: 'absolute',
            top: 'calc(100% + 6px)',
            left: 0,
            width: '100%',
            minWidth: '220px',
            background: '#ffffff',
            border: '1px solid #e2e8f0',
            borderRadius: '14px',
            boxShadow: '0 12px 30px -4px rgba(15, 23, 42, 0.14), 0 4px 10px -2px rgba(15, 23, 42, 0.05)',
            padding: '0.375rem',
            zIndex: 99999,
            maxHeight: '260px',
            overflowY: 'auto',
          }}
        >
          {options.map((option, idx) => {
            const isSelected = option.value === value;
            const showGroup = !!option.group && option.group !== options[idx - 1]?.group;
            return (
              <React.Fragment key={option.value}>
              {showGroup && (
                <div style={{ padding: '0.5rem 0.75rem 0.25rem', fontSize: '0.6875rem', fontWeight: 800, letterSpacing: '0.04em', textTransform: 'uppercase', color: '#94a3b8' }}>
                  {option.group}
                </div>
              )}
              <div
                onClick={() => {
                  onChange(option.value);
                  setIsOpen(false);
                }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '0.5rem',
                  padding: '0.55rem 0.75rem',
                  borderRadius: '9px',
                  background: isSelected ? '#eff2fe' : 'transparent',
                  color: isSelected ? '#3c50e0' : '#1c2434',
                  fontSize: '0.8125rem',
                  fontWeight: isSelected ? 700 : 500,
                  cursor: 'pointer',
                  transition: 'background-color 0.12s ease',
                }}
                onMouseEnter={e => {
                  if (!isSelected) (e.currentTarget as HTMLElement).style.background = '#f8fafc';
                }}
                onMouseLeave={e => {
                  if (!isSelected) (e.currentTarget as HTMLElement).style.background = 'transparent';
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', overflow: 'hidden' }}>
                  <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {option.label}
                  </span>
                  {option.count !== undefined && (
                    <span style={{
                      background: isSelected ? '#dbe4fe' : '#f1f5f9',
                      color: isSelected ? '#3c50e0' : '#64748b',
                      fontSize: '0.7rem', fontWeight: 700, padding: '0.1rem 0.4rem', borderRadius: '6px'
                    }}>
                      {option.count}
                    </span>
                  )}
                  {option.badge && (
                    <span style={{
                      background: option.badgeBg || '#eff6ff',
                      color: option.badgeColor || '#2563eb',
                      fontSize: '0.6875rem', fontWeight: 800, padding: '0.1rem 0.4rem', borderRadius: '6px'
                    }}>
                      {option.badge}
                    </span>
                  )}
                </div>
                {isSelected && <Check size={14} color="#3c50e0" style={{ flexShrink: 0 }} />}
              </div>
              </React.Fragment>
            );
          })}
        </div>
      )}
    </div>
  );
}
