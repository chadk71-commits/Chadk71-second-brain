import React, { useEffect, useRef, useState } from 'react';

export const Section: React.FC<{ title: string; hint?: string; open?: boolean; children: React.ReactNode }> = ({ title, hint, open, children }) => (
  <details className="hs-section" open={open}>
    <summary>{title}</summary>
    <div className="hs-section-body">
      {hint && <p className="hs-hint">{hint}</p>}
      {children}
    </div>
  </details>
);

export const Field: React.FC<{ label: string; children: React.ReactNode; compact?: boolean }> = ({ label, children, compact }) => (
  <label className={`hs-field ${compact ? 'compact' : ''}`}>
    <span className="l">{label}</span>
    {children}
  </label>
);

export const TextField: React.FC<{ label: string; value: string; onChange: (v: string) => void; multiline?: boolean; rows?: number; placeholder?: string; testid?: string }> = ({ label, value, onChange, multiline, rows, placeholder, testid }) => (
  <Field label={label}>
    {multiline ? (
      <textarea data-testid={testid} rows={rows ?? 2} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
    ) : (
      <input data-testid={testid} type="text" value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
    )}
  </Field>
);

/** Number box that lets you type freely ("7." or empty) and only reports real numbers. */
export const NumberField: React.FC<{ label: string; value: number; onChange: (v: number) => void; min: number; max: number; step: number; compact?: boolean; testid?: string }> = ({ label, value, onChange, min, max, step, compact, testid }) => {
  const [text, setText] = useState(String(value));
  const last = useRef(value);
  useEffect(() => {
    if (value !== last.current) {
      last.current = value;
      setText(String(value));
    }
  }, [value]);
  return (
    <Field label={label} compact={compact}>
      <input
        data-testid={testid}
        type="number"
        value={text}
        min={min}
        max={max}
        step={step}
        onChange={(e) => {
          setText(e.target.value);
          const n = Number(e.target.value);
          if (e.target.value !== '' && Number.isFinite(n) && n >= min && n <= max) {
            last.current = n;
            onChange(n);
          }
        }}
        onBlur={() => setText(String(last.current))}
      />
    </Field>
  );
};

export const Slider: React.FC<{ label: string; value: number; onChange: (v: number) => void; min: number; max: number }> = ({ label, value, onChange, min, max }) => (
  <label className="hs-slider">
    <span className="l">{label}</span>
    <input type="range" min={min} max={max} step={0.01} value={value} onChange={(e) => onChange(Number(e.target.value))} />
    <span className="v">{Math.round(value * 100)}%</span>
  </label>
);

export const Check: React.FC<{ label: string; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean; strong?: boolean }> = ({ label, checked, onChange, disabled, strong }) => (
  <label className={`hs-check ${strong ? 'strong' : ''} ${disabled ? 'disabled' : ''}`}>
    <input type="checkbox" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
    <span>{label}</span>
  </label>
);

export const ColorField: React.FC<{ label: string; value: string; onChange: (v: string) => void }> = ({ label, value, onChange }) => (
  <label className="hs-color">
    <input type="color" value={/^#[0-9a-fA-F]{6}$/.test(value) ? value : '#000000'} onChange={(e) => onChange(e.target.value.toUpperCase())} />
    <span className="l">{label}</span>
    <span className="v">{value}</span>
  </label>
);

export const UploadButton: React.FC<{ label: string; accept: string; onFile: (f: File) => void | Promise<void> }> = ({ label, accept, onFile }) => {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  return (
    <>
      <button type="button" className="hs-btn small" disabled={busy} onClick={() => input.current?.click()}>
        {busy ? 'Uploading…' : `⬆ ${label}`}
      </button>
      <input
        ref={input}
        type="file"
        accept={accept}
        hidden
        onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (!f) return;
          setBusy(true);
          try {
            await onFile(f);
          } finally {
            setBusy(false);
          }
        }}
      />
    </>
  );
};
