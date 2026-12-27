import { useCallback, useEffect, useRef, useState } from 'react';
import { ImagePlus, X } from 'lucide-react';

// Image picker for work proof: drag and drop, paste from the clipboard (Ctrl+V), or click to browse.
// The parent owns the chosen File and uploads it when the form is submitted.

export const PROOF_MAX_BYTES = 8 * 1024 * 1024;
const ACCEPTED = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];

interface Props {
  file: File | null;
  onChange: (file: File | null) => void;
  disabled?: boolean;
}

function formatSize(bytes: number) {
  return bytes >= 1024 * 1024 ? (bytes / (1024 * 1024)).toFixed(1) + ' MB' : Math.max(1, Math.round(bytes / 1024)) + ' KB';
}

export default function ProofImagePicker({ file, onChange, disabled = false }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState('');
  const [preview, setPreview] = useState('');

  // Preview URL for the chosen image
  useEffect(() => {
    if (!file) { setPreview(''); return; }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const accept = useCallback((candidate: File | undefined | null) => {
    if (!candidate) return;
    if (!ACCEPTED.includes(candidate.type)) { setError('Please use a PNG, JPG, WEBP or GIF image.'); return; }
    if (candidate.size > PROOF_MAX_BYTES) { setError('That image is larger than 8 MB.'); return; }
    setError('');
    // Pasted screenshots are all called "image.png": give them a readable name
    const named = candidate.name && candidate.name !== 'image.png'
      ? candidate
      : new File([candidate], 'pasted-image-' + Date.now() + '.' + (candidate.type.split('/')[1] || 'png').replace('jpeg', 'jpg'), { type: candidate.type });
    onChange(named);
  }, [onChange]);

  // Paste an image from the clipboard anywhere in the form (text pastes are left alone)
  useEffect(() => {
    if (disabled) return;
    const onPaste = (e: ClipboardEvent) => {
      const items = Array.from(e.clipboardData?.items || []);
      const img = items.find(i => i.kind === 'file' && i.type.startsWith('image/'));
      if (!img) return;
      e.preventDefault();
      accept(img.getAsFile());
    };
    document.addEventListener('paste', onPaste);
    return () => document.removeEventListener('paste', onPaste);
  }, [accept, disabled]);

  const openPicker = () => { if (!disabled) inputRef.current?.click(); };

  return (
    <div>
      <input
        ref={inputRef}
        type="file"
        accept={ACCEPTED.join(',')}
        hidden
        onChange={e => { accept(e.target.files?.[0]); e.target.value = ''; }}
      />

      {file && preview ? (
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.875rem', padding: '0.625rem', border: '1px solid #e2e8f0', borderRadius: '12px', background: '#f8fafc' }}>
          <img src={preview} alt="Image preview" style={{ width: '72px', height: '72px', objectFit: 'cover', borderRadius: '10px', border: '1px solid #e2e8f0', flexShrink: 0 }} />
          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{ fontSize: '0.8125rem', fontWeight: 700, color: '#0f172a', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{file.name}</div>
            <div style={{ fontSize: '0.75rem', fontWeight: 600, color: '#64748b' }}>{formatSize(file.size)}</div>
            <button type="button" onClick={openPicker} disabled={disabled} style={{ marginTop: '0.25rem', background: 'none', border: 'none', padding: 0, color: '#2563eb', fontSize: '0.75rem', fontWeight: 800, cursor: disabled ? 'not-allowed' : 'pointer' }}>
              Replace image
            </button>
          </div>
          <button
            type="button"
            onClick={() => { setError(''); onChange(null); }}
            disabled={disabled}
            aria-label="Remove image"
            title="Remove image"
            style={{ width: '32px', height: '32px', borderRadius: '10px', border: '1px solid #e2e8f0', background: '#ffffff', color: '#64748b', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: disabled ? 'not-allowed' : 'pointer', flexShrink: 0 }}
          >
            <X size={16} />
          </button>
        </div>
      ) : (
        <div
          role="button"
          tabIndex={disabled ? -1 : 0}
          aria-label="Add an image: drag and drop, paste, or click to browse"
          onClick={openPicker}
          onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openPicker(); } }}
          onDragOver={e => { e.preventDefault(); if (!disabled) setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onDrop={e => {
            e.preventDefault();
            setDragging(false);
            if (!disabled) accept(e.dataTransfer.files?.[0]);
          }}
          style={{
            display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '0.35rem',
            padding: '1.1rem 1rem', textAlign: 'center', cursor: disabled ? 'not-allowed' : 'pointer',
            border: `1.5px dashed ${dragging ? '#3c50e0' : '#cbd5e1'}`, borderRadius: '12px',
            background: dragging ? '#eff2fe' : '#f8fafc', color: dragging ? '#3c50e0' : '#64748b',
            transition: 'border-color 150ms cubic-bezier(0.23,1,0.32,1), background-color 150ms cubic-bezier(0.23,1,0.32,1), color 150ms cubic-bezier(0.23,1,0.32,1)',
            outline: 'none',
          }}
          onFocus={e => { e.currentTarget.style.borderColor = '#3c50e0'; }}
          onBlur={e => { if (!dragging) e.currentTarget.style.borderColor = '#cbd5e1'; }}
        >
          <ImagePlus size={22} />
          <div style={{ fontSize: '0.8125rem', fontWeight: 700 }}>{dragging ? 'Drop the image here' : 'Drag and drop an image, or click to browse'}</div>
          <div style={{ fontSize: '0.75rem', fontWeight: 600, color: '#94a3b8' }}>You can also paste a screenshot with Ctrl+V. PNG, JPG, WEBP or GIF, up to 8 MB.</div>
        </div>
      )}

      {error && <div role="alert" style={{ marginTop: '0.4rem', fontSize: '0.75rem', fontWeight: 700, color: '#dc2626' }}>{error}</div>}
    </div>
  );
}
