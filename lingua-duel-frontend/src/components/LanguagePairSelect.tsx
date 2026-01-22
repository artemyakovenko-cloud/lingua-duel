import React from 'react';

const langs = [
  { code: 'en', label: 'English' },
  { code: 'pl', label: 'Polski' },
  { code: 'uk', label: 'Українська' },
];

export function LanguagePairSelect({
  from, to, onChange,
}: { from: string; to: string; onChange: (f: string, t: string) => void }) {
  return (
    <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
      <select value={from} onChange={(e) => onChange(e.target.value, to)}>
        {langs.filter(l => l.code !== to).map((l) => (
          <option key={l.code} value={l.code}>{l.label}</option>
        ))}
      </select>
      <span>→</span>
      <select value={to} onChange={(e) => onChange(from, e.target.value)}>
        {langs.filter(l => l.code !== from).map((l) => (
          <option key={l.code} value={l.code}>{l.label}</option>
        ))}
      </select>
    </div>
  );
}