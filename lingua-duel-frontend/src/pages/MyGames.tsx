import { useEffect, useState } from 'react';
import { useUser } from '../store/useUser';
import { Link } from 'react-router-dom';
import { get } from '../lib/api';

type GameSummary = {
  gameId: string;
  date: string;
  from: string;
  to: string;
  level: string;
  mode: string;
  userPoints: number;
  botPoints: number;
};

export default function MyGames() {
  const { userId } = useUser();
  const [games, setGames] = useState<GameSummary[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const res = await get(`/user/${userId}/games`);
      setGames(res || []);
      setLoading(false);
    })();
  }, [userId]);

  if (loading) return <div className="card">Loading...</div>;

  return (
    <div className="history-card">
      <h2 className="history-title">Game History</h2>

      {!games.length && <div>No games yet 😅</div>}

      {games.map((g) => (
        <Link key={g.gameId} to={`/game/${g.gameId}`} className="history-item">
          <div className="history-item-header">
            <span className="history-item-title">
              {g.from.toUpperCase()} → {g.to.toUpperCase()} ({g.level} • {g.mode})
            </span>
            <span style={{ fontSize: 13, opacity: 0.7 }}>
              {new Date(g.date).toLocaleString()}
            </span>
          </div>

          <div className="history-item-score">
            You <strong>{g.userPoints}</strong> : <strong>{g.botPoints}</strong> Bot
          </div>
        </Link>
      ))}
    </div>
  );
}