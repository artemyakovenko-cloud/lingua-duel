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
