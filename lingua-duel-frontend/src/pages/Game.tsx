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
  const round = data!.rounds[idx];

  async function handleAnswer(answer: string) {
    if (!round) return;
    await post('/game/answer', {
      gameId: data!.gameId,
      roundId: round.roundId,
      mode,
      answer,
      startedAt: startTsRef.current
    });
    const next = idx + 1;
    if (next >= data!.rounds.length) {
      const res: any = await post('/game/finish', { gameId: data!.gameId });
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
