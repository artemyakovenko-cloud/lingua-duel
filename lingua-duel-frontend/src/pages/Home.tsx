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
