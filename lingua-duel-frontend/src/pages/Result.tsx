import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { get } from '../lib/api';

type Answer = {
  text: string;
  isCorrect?: boolean;
  points?: number;
  timeMs?: number;
};

type RoundResult = {
  roundId: string;
  prompt: string;
  correct: string;
  player: Answer;
  bot: Answer;
  choices?: string[];
};

type ResultState = {
  gameId?: string;
  userPoints: number;
  botPoints: number;
  win?: boolean;
  mode?: 'flashcards' | 'typing' | 'multiple-choice' | 'mcq' | 'typein';
  level?: 'A1'|'A2'|'B1'|'B2'|'C1'|'C2';
  from?: string;
  to?: string;
  rounds?: RoundResult[];
};

export default function Result() {
  const { state } = useLocation() as { state?: ResultState };
  const { gameId: paramGameId } = useParams<{ gameId: string }>();
  const nav = useNavigate();

  const [data, setData] = useState<ResultState | null>(state ?? null);
  const [loading, setLoading] = useState<boolean>(!state && !!paramGameId);
  const [err, setErr] = useState<string | null>(null);

  // Фетчимо з бекенда, коли відкрили /result/:gameId без state
  useEffect(() => {
    if (state || !paramGameId) return;
    (async () => {
      try {
        setLoading(true);
        // очікуємо уніфіковану відповідь бекенду
        // { gameId, from, to, level, mode, userPoints, botPoints, rounds: [...] }
        const res = await get(`/game/${paramGameId}`);
        setData({
          gameId: res.gameId,
          from: res.from,
          to: res.to,
          level: res.level,
          mode: res.mode,
          userPoints: res.userPoints ?? 0,
          botPoints: res.botPoints ?? 0,
          win: (res.userPoints ?? 0) > (res.botPoints ?? 0),
          rounds: res.rounds ?? [],
        });
        setErr(null);
      } catch (e: any) {
        setErr(e?.message || 'Failed to load result');
      } finally {
        setLoading(false);
      }
    })();
  }, [state, paramGameId]);

  if (loading) return <div className="card" style={{ maxWidth: 1000, margin: '24px auto', padding: 24 }}>Loading…</div>;

  if (err) return (
    <div className="card" style={{ maxWidth: 1000, margin: '24px auto', padding: 24 }}>
      <h2>Error</h2>
      <div style={{ opacity: .8, whiteSpace: 'pre-wrap' }}>{err}</div>
      <Link to="/" className="button" style={{ display: 'inline-block', marginTop: 12 }}>Go Home</Link>
    </div>
  );

  if (!data) return (
    <div className="card" style={{ maxWidth: 1000, margin: '24px auto', padding: 24 }}>
      <h2>Not found</h2>
      <Link to="/" className="button" style={{ display: 'inline-block', marginTop: 12 }}>Go Home</Link>
    </div>
  );

  const userPoints = data.userPoints ?? 0;
  const botPoints = data.botPoints ?? 0;
  const win = data.win ?? (userPoints > botPoints);
  const rounds = data.rounds ?? [];

  const modeLabel = (m?: ResultState['mode']) => {
    if (!m) return '';
    if (m === 'mcq') return 'MULTIPLE-CHOICE';
    if (m === 'typein') return 'TYPING';
    return m.toUpperCase();
  };

  const toExternalMode = (m?: ResultState['mode']): 'multiple-choice' | 'typing' => {
    if (!m) return 'multiple-choice';
    if (m === 'mcq') return 'multiple-choice';
    if (m === 'typein') return 'typing';
    if (m === 'multiple-choice' || m === 'typing') return m;
    return 'multiple-choice';
  };

  const againUrl =
    data.from && data.to && data.level
      ? `/play?from=${data.from}&to=${data.to}&level=${data.level}&mode=${toExternalMode(data.mode)}`
      : '/';

  return (
    <div className="card" style={{ maxWidth: 1000, margin: '24px auto', padding: 24 }}>
      <button
        onClick={() => nav('/')}
        style={{ background: 'transparent', border: 0, opacity: 0.75, cursor: 'pointer' }}
      >
        ← Home
      </button>

      <h2 style={{ marginTop: 8 }}>
        {win ? 'You Win! 🏆' : userPoints === botPoints ? 'Draw' : 'You Lose'}
      </h2>

      <div style={{ opacity: 0.8, marginBottom: 12 }}>
        {modeLabel(data.mode)} {data.level ? `• ${data.level}` : ''}{' '}
        {data.from && data.to ? `• ${data.from.toUpperCase()}→${data.to.toUpperCase()}` : ''}
        {data.gameId ? ` • #${data.gameId.slice(0, 8)}` : ''}
      </div>

      {/* Підсумковий рахунок */}
      <div style={{ display: 'flex', gap: 16, alignItems: 'center', marginBottom: 16 }}>
        <ScoreBox title="You" value={userPoints} highlight={userPoints >= botPoints} />
        <div style={{ opacity: 0.6 }}>vs</div>
        <ScoreBox title="Bot" value={botPoints} highlight={botPoints >= userPoints} />
        {!!rounds.length && (
          <div style={{ marginLeft: 'auto', fontSize: 12, opacity: 0.75 }}>
            Rounds: {rounds.length}
          </div>
        )}
      </div>

      {/* Таблиця раундів */}
      {!!rounds.length && (
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'separate', borderSpacing: 0 }}>
            <thead>
              <tr style={{ textAlign: 'left' }}>
                <Th>#</Th>
                <Th>Prompt</Th>
                <Th>Correct</Th>
                <Th>You</Th>
                <Th>Bot</Th>
                <Th style={{ width: 90 }}>Points</Th>
              </tr>
            </thead>
            <tbody>
              {rounds.map((r, i) => (
                <tr key={r.roundId || i} style={{ borderTop: '1px solid rgba(255,255,255,.08)' }}>
                  <Td mono>{i + 1}</Td>
                  <Td>
                    <div style={{ fontWeight: 600 }}>{r.prompt}</div>
                    {r.choices?.length ? (
                      <div style={{ fontSize: 12, opacity: 0.7 }}>
                        choices: {r.choices.join(' · ')}
                      </div>
                    ) : null}
                  </Td>
                  <Td>{r.correct}</Td>
                  <Td>
                    <AnswerPill text={r.player?.text ?? ''} ok={r.player?.isCorrect} timeMs={r.player?.timeMs} />
                  </Td>
                  <Td>
                    <AnswerPill text={r.bot?.text ?? ''} ok={r.bot?.isCorrect} timeMs={r.bot?.timeMs} />
                  </Td>
                  <Td mono>
                    <div>You: {r.player?.points ?? 0}</div>
                    <div>Bot: {r.bot?.points ?? 0}</div>
                  </Td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div style={{ display: 'flex', gap: 8, marginTop: 16, justifyContent: "space-between" }}>
        <Link to={againUrl} className="button" style={{ border: '1px solid #333', background: 'transparent' }}>
          Play Again
        </Link>
        <Link to="/history" className="button" style={{ border: '1px solid #333', background: 'transparent' }}>
          Game History
        </Link>
      </div>
    </div>
  );
}

function ScoreBox({ title, value, highlight }: { title: string; value: number; highlight?: boolean }) {
  return (
    <div
      style={{
        padding: '10px 14px',
        borderRadius: 12,
        border: '1px solid rgba(255,255,255,.1)',
        background: highlight ? 'rgba(0,180,90,.12)' : 'transparent',
        minWidth: 120,
      }}
    >
      <div style={{ opacity: 0.7, fontSize: 12 }}>{title}</div>
      <div style={{ fontSize: 24, fontWeight: 700 }}>{value}</div>
    </div>
  );
}

function Th({ children, style }: any) {
  return <th style={{ padding: '8px 10px', fontSize: 12, opacity: 0.75, ...style }}>{children}</th>;
}
function Td({ children, mono }: { children: any; mono?: boolean }) {
  return <td style={{ padding: '10px', fontFamily: mono ? 'ui-monospace, SFMono-Regular, Menlo, monospace' : undefined }}>{children}</td>;
}

function AnswerPill({ text, ok, timeMs }: { text?: string; ok?: boolean; timeMs?: number }) {
  return (
    <div
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 8,
        padding: '6px 10px',
        borderRadius: 999,
        border: '1px solid rgba(255,255,255,.12)',
        background: ok === undefined ? 'transparent' : ok ? 'rgba(0,180,90,.12)' : 'rgba(230,80,80,.12)',
      }}
    >
      <span>{text && text.length ? text : '—'}</span>
      {typeof timeMs === 'number' && <span style={{ fontSize: 11, opacity: 0.65 }}>{Math.round(timeMs / 100) / 10}s</span>}
      {ok === true && <span style={{ fontSize: 12 }}>✓</span>}
      {ok === false && <span style={{ fontSize: 12 }}>✗</span>}
    </div>
  );
}