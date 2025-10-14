import { Link, useNavigate } from 'react-router-dom';
import { useUser } from '../store/useUser';
import { useState } from 'react';

// невеликий внутрішній компонент для вибору мов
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
  const [from, setFrom] = useState<'en' | 'pl'>('en');
  const [to, setTo] = useState<'uk'>('uk');

  const handlePlay = () => {
    nav(`/play?from=${from}&to=${to}`);
  };

  return (
    <div className="card grid" style={{ gap: 16 }}>
      <h2>Ready to play?</h2>

      <div className="grid" style={{ gap: 8 }}>
        <h3>Choose language pair</h3>
        <LanguagePairSelect from={from} to={to} onChange={(f, t) => {
          if (f === t) return;
          setFrom(f as 'en' | 'pl');
          setTo(t as 'uk');
        }} />
      </div>

      <button className="button" onClick={handlePlay}>Play</button>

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