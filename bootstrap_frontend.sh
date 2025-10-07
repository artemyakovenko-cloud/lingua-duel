#!/bin/bash
set -euo pipefail

ROOT="lingua-duel-frontend"
echo ">> Creating $ROOT ..."
rm -rf "$ROOT"
mkdir -p "$ROOT/src/pages" "$ROOT/src/store" "$ROOT/src/lib"

# package.json
cat > "$ROOT/package.json" <<'JSON'
{
  "name": "lingua-duel-frontend",
  "private": true,
  "version": "0.1.0",
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "tsc -b && vite build",
    "preview": "vite preview"
  },
  "dependencies": {
    "react": "^18.3.1",
    "react-dom": "^18.3.1",
    "react-router-dom": "^6.26.2",
    "zustand": "^4.5.4",
    "zod": "^3.23.8"
  },
  "devDependencies": {
    "@types/react": "^18.2.67",
    "@types/react-dom": "^18.2.22",
    "typescript": "^5.5.4",
    "vite": "^5.4.0",
    "@vitejs/plugin-react": "^4.3.1"
  }
}
JSON

# tsconfig
cat > "$ROOT/tsconfig.json" <<'JSON'
{
  "compilerOptions": {
    "target": "ES2022",
    "lib": ["ES2022","DOM","DOM.Iterable"],
    "module": "ESNext",
    "jsx": "react-jsx",
    "moduleResolution": "Bundler",
    "strict": true,
    "skipLibCheck": true
  },
  "include": ["src"]
}
JSON

# vite config
cat > "$ROOT/vite.config.ts" <<'TS'
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
export default defineConfig({ plugins: [react()] });
TS

# index.html
cat > "$ROOT/index.html" <<'HTML'
<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Lingua Duel</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
HTML

# styles
cat > "$ROOT/src/styles.css" <<'CSS'
:root { --pad:16px; --gap:12px; font-family: system-ui,-apple-system,Segoe UI,Roboto,Ubuntu,Cantarell,Noto Sans,sans-serif; }
* { box-sizing: border-box; } body{ margin:0; background:#0b0d12; color:#f4f6fb; }
.container { max-width:640px; margin:0 auto; padding:var(--pad); }
.card { background:#121522; border:1px solid #1e2437; border-radius:16px; padding:20px; box-shadow:0 6px 20px rgba(0,0,0,.25); }
.button { display:inline-block; padding:12px 16px; border-radius:12px; background:#2e6af7; color:#fff; border:none; font-weight:600; cursor:pointer; }
.button:disabled { opacity:.5; }
.input { width:100%; padding:12px; border-radius:10px; border:1px solid #2a2f45; background:#0f1320; color:#f4f6fb; }
.grid { display:grid; grid-template-columns:1fr; gap:var(--gap); }
.choices { display:grid; grid-template-columns:1fr 1fr; gap:var(--gap); }
.choice { padding:12px; background:#0f1320; border:1px solid #2a2f45; border-radius:10px; cursor:pointer; }
.timer { width:100%; height:6px; background:#1e2437; border-radius:20px; overflow:hidden; margin:8px 0 16px; }
.timer > div { height:100%; background:#53d36b; width:100%; transition:width .2s linear; }
.link { color:#7aa7ff; text-decoration:none; }
.header { display:flex; align-items:center; justify-content:space-between; margin-bottom:12px; }
.nick { opacity:.9; font-size:14px; }
CSS

# main + router
cat > "$ROOT/src/main.tsx" <<'TS'
import React from 'react';
import ReactDOM from 'react-dom/client';
import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import './styles.css';
import App from './App';
import Home from './pages/Home';
import Game from './pages/Game';
import Result from './pages/Result';
import Leaderboard from './pages/Leaderboard';
import NotFound from './pages/NotFound';

const router = createBrowserRouter([
  { path: '/', element: <App />, children: [
    { index: true, element: <Home /> },
    { path: 'play', element: <Game /> },
    { path: 'result', element: <Result /> },
    { path: 'leaderboard', element: <Leaderboard /> }
  ]},
  { path: '*', element: <NotFound /> }
]);

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode><RouterProvider router={router} /></React.StrictMode>
);
TS

# App
cat > "$ROOT/src/App.tsx" <<'TS'
import { Outlet, Link } from 'react-router-dom';
import { useUser } from './store/useUser';

export default function App() {
  const { nickname } = useUser();
  return (
    <div className="container">
      <div className="header">
        <Link to="/" className="link">Lingua Duel</Link>
        <div className="nick">{nickname ? \`@\${nickname}\` : ''}</div>
      </div>
      <Outlet />
    </div>
  );
}
TS

# lib/api
cat > "$ROOT/src/lib/api.ts" <<'TS'
const API = import.meta.env.VITE_API_URL || 'http://localhost:8080';
export async function post<T>(path: string, body: any): Promise<T> {
  const res = await fetch(`${API}${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}
export async function get<T>(path: string): Promise<T> {
  const res = await fetch(`${API}${path}`);
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}
TS

# store/useUser
cat > "$ROOT/src/store/useUser.ts" <<'TS'
import { create } from 'zustand';
import { post } from '../lib/api';

type State = { userId: string | null; nickname: string; ready: boolean; rename: (nickname: string) => Promise<void>; };

export const useUser = create<State>((set, get) => ({
  userId: null,
  nickname: '',
  ready: false,
  rename: async (nickname: string) => {
    const userId = get().userId!;
    await post('/auth/rename', { userId, nickname });
    set({ nickname });
  }
}));

// auto guest init
(async () => {
  try {
    const raw = localStorage.getItem('lingua_user');
    if (raw) {
      const u = JSON.parse(raw);
      useUser.setState({ userId: u.userId, nickname: u.nickname, ready: true });
    } else {
      const res = await post<{ userId: string; nickname: string }>('/auth/guest', {});
      localStorage.setItem('lingua_user', JSON.stringify(res));
      useUser.setState({ userId: res.userId, nickname: res.nickname, ready: true });
    }
  } catch (e) {
    console.error(e);
    useUser.setState({ ready: true });
  }
})();
TS

# pages/Home
cat > "$ROOT/src/pages/Home.tsx" <<'TS'
import { Link } from 'react-router-dom';
import { useUser } from '../store/useUser';
import { useState } from 'react';

export default function Home() {
  const { nickname, rename } = useUser();
  const [nick, setNick] = useState(nickname);
  return (
    <div className="card grid">
      <h2>Ready to play?</h2>
      <Link to="/play" className="button">Play</Link>
      <div>
        <h3>Nickname</h3>
        <div className="grid">
          <input className="input" value={nick} onChange={(e) => setNick(e.target.value)} placeholder="your nickname" />
          <button className="button" onClick={() => rename(nick)}>Save</button>
        </div>
      </div>
      <Link to="/leaderboard" className="link">View Leaderboard</Link>
    </div>
  );
}
TS

# pages/Game
cat > "$ROOT/src/pages/Game.tsx" <<'TS'
import { useEffect, useRef, useState } from 'react';
import { post } from '../lib/api';
import { useUser } from '../store/useUser';
import { useNavigate } from 'react-router-dom';

type RoundPayload = { roundId: string; word: { id: string; from: string; to: string }; choices?: string[] };
type StartRes = { gameId: string; rounds: RoundPayload[]; timerMs: number };

export default function Game() {
  const nav = useNavigate();
  const { userId } = useUser();
  const [mode, setMode] = useState<'mcq' | 'typein'>('mcq');
  const [data, setData] = useState<StartRes | null>(null);
  const [idx, setIdx] = useState(0);
  const [status, setStatus] = useState<'playing'|'done'>('playing');
  const startTsRef = useRef<number>(0);
  const [bar, setBar] = useState(100);

  useEffect(() => {
    (async () => {
      const res = await post<StartRes>('/game/start', { userId, mode });
      setData(res);
      setIdx(0);
      setStatus('playing');
      startTsRef.current = Date.now();
      setBar(100);
    })();
  }, [mode, userId]);

  useEffect(() => {
    if (!data || status !== 'playing') return;
    const timer = setInterval(() => {
      const elapsed = Date.now() - startTsRef.current;
      const pct = Math.max(0, 100 - (elapsed / data.timerMs) * 100);
      setBar(pct);
      if (elapsed >= data.timerMs) handleAnswer('');
    }, 100);
    return () => clearInterval(timer);
  }, [data, status]);

  if (!data) return <div className="card">Loading...</div>;
  const round = data.rounds[idx];

  async function handleAnswer(answer: string) {
    if (!round) return;
    await post('/game/answer', { gameId: data.gameId, roundId: round.roundId, mode, answer, startedAt: startTsRef.current });
    const next = idx + 1;
    if (next >= data.rounds.length) {
      const res: any = await post('/game/finish', { gameId: data.gameId });
      nav('/result', { state: res });
      setStatus('done');
    } else {
      setIdx(next);
      startTsRef.current = Date.now();
      setBar(100);
    }
  }

  return (
    <div className="card grid">
      <div style={{display:'flex', gap:12}}>
        <button className="button" onClick={() => setMode('mcq')} disabled={mode==='mcq'}>MCQ</button>
        <button className="button" onClick={() => setMode('typein')} disabled={mode==='typein'}>Type-in</button>
      </div>
      <div className="timer"><div style={{width: `${bar}%`}} /></div>
      <div>
        <div style={{opacity:.8, fontSize:14}}>Translate to Ukrainian:</div>
        <h2 style={{margin: '8px 0 4px'}}>{round.word.from}</h2>
      </div>
      {mode === 'mcq' ? (
        <div className="choices">
          {round.choices!.map((c) => (
            <div key={c} className="choice" onClick={() => handleAnswer(c)}>{c}</div>
          ))}
        </div>
      ) : (
        <form onSubmit={(e)=>{e.preventDefault(); const form = e.target as HTMLFormElement; const val = (form.elements.namedItem('ans') as HTMLInputElement).value; handleAnswer(val);}}>
          <input name="ans" autoFocus className="input" placeholder="type here..." />
        </form>
      )}
    </div>
  );
}
TS

# pages/Result
cat > "$ROOT/src/pages/Result.tsx" <<'TS'
import { useLocation, Link } from 'react-router-dom';
export default function Result() {
  const { state } = useLocation() as any;
  const userPoints = state?.userPoints ?? 0;
  const botPoints = state?.botPoints ?? 0;
  const win = !!state?.win;
  return (
    <div className="card grid">
      <h2>{win ? 'You Win! 🏆' : userPoints===botPoints ? 'Draw' : 'You Lose'}</h2>
      <div>Score: You {userPoints} — Bot {botPoints}</div>
      <Link to="/" className="button">Play Again</Link>
    </div>
  );
}
TS

# pages/Leaderboard
cat > "$ROOT/src/pages/Leaderboard.tsx" <<'TS'
import { useEffect, useState } from 'react';
import { get } from '../lib/api';
type Row = { nickname: string; points: number; when: string };
export default function Leaderboard() {
  const [rows, setRows] = useState<Row[]>([]);
  useEffect(()=>{ (async()=> setRows(await get<Row[]>('/leaderboard')))(); },[]);
  return (
    <div className="card">
      <h2>Global Leaderboard</h2>
      <ol>
        {rows.map((r,i)=> (
          <li key={i} style={{margin:'8px 0'}}>
            <strong>{r.nickname}</strong> — {r.points} pts <span style={{opacity:.6}}>({new Date(r.when).toLocaleDateString()})</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
TS

# pages/NotFound
cat > "$ROOT/src/pages/NotFound.tsx" <<'TS'
import { Link } from 'react-router-dom';
export default function NotFound() { return <div className="card grid"><h2>Not found</h2><Link to="/" className="button">Go Home</Link></div>; }
TS

echo ">> Frontend scaffolded at $ROOT"

