import { Link, useNavigate } from 'react-router-dom';
import { useUser } from '../store/useUser';
import { useState } from 'react';

// доступні мови
const langs = [
  { code: 'en', label: 'English' },
  { code: 'pl', label: 'Polski' },
  { code: 'uk', label: 'Українська' },
];

function LanguagePairSelect({
  from,
  to,
  onChange,
}: {
  from: string;
  to: string;
  onChange: (f: string, t: string) => void;
}) {
  return (
    <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
      <select value={from} onChange={(e) => onChange(e.target.value, to)}>
        {langs
          .filter((l) => l.code !== to)
          .map((l) => (
            <option key={l.code} value={l.code}>
              {l.label}
            </option>
          ))}
      </select>
      <span>→</span>
      <select value={to} onChange={(e) => onChange(from, e.target.value)}>
        {langs
          .filter((l) => l.code !== from)
          .map((l) => (
            <option key={l.code} value={l.code}>
              {l.label}
            </option>
          ))}
      </select>
    </div>
  );
}

export default function Home() {
  const { nickname, rename } = useUser();
  const [nick, setNick] = useState(nickname);

  const nav = useNavigate();

  // нові поля
  const [from, setFrom] = useState<'en' | 'pl'>('en');
  const [to, setTo] = useState<'uk'>('uk');
  const [level, setLevel] = useState<'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2' | ''>('');
  const [mode, setMode] = useState<'flashcards' | 'multiple-choice' | 'typing' | ''>('');

  const canPlay = !!from && !!to && !!level && !!mode;

  const handlePlay = () => {
    if (!canPlay) return;
    nav(`/play?from=${from}&to=${to}&level=${level}&mode=${mode}`);
  };

  return (
    <div className="card grid" style={{ gap: 16 }}>
      <h2>Ready to play?</h2>

      {/* вибір мов */}
      <div className="grid" style={{ gap: 8 }}>
        <h3>Choose language pair</h3>
        <LanguagePairSelect
          from={from}
          to={to}
          onChange={(f, t) => {
            if (f === t) return;
            setFrom(f as 'en' | 'pl');
            setTo(t as 'uk');
          }}
        />
      </div>

      {/* вибір рівня */}
      <div className="grid" style={{ gap: 8 }}>
        <h3>Choose level</h3>
        <select
          className="input"
          value={level}
          onChange={(e) => setLevel(e.target.value as any)}
        >
          <option value="">Select CEFR level</option>
          <option value="A1">A1</option>
          <option value="A2">A2</option>
          <option value="B1">B1</option>
          <option value="B2">B2</option>
          <option value="C1">C1</option>
          <option value="C2">C2</option>
        </select>
      </div>

      {/* вибір режиму */}
      <div className="grid" style={{ gap: 8 }}>
        <h3>Choose game mode</h3>
        <select
          className="input"
          value={mode}
          onChange={(e) => setMode(e.target.value as any)}
        >
          <option value="">Select mode</option>
          <option value="flashcards">Flashcards</option>
          <option value="typing">Typing</option>
        </select>
      </div>

      <button
        className="button"
        onClick={handlePlay}
        disabled={!canPlay}
        style={{
          opacity: canPlay ? 1 : 0.5,
          cursor: canPlay ? 'pointer' : 'not-allowed',
        }}
      >
        Play
      </button>

      <div>
        <h3>Nickname</h3>
        <div className="grid">
          <input
            className="input"
            value={nick}
            onChange={(e) => setNick(e.target.value)}
            placeholder="your nickname"
          />
          <button className="button" onClick={() => rename(nick)}>
            Save
          </button>
        </div>
      </div>

      <Link to="/leaderboard" className="link">
        View Leaderboard
      </Link>
    </div>
  );
}