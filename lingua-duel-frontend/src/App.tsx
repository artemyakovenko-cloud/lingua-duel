import { Outlet, Link } from 'react-router-dom';
import { useUser } from './store/useUser';

export default function App() {
  const { nickname } = useUser();
  return (
    <div className="container">
      <div className="header">
        <Link to="/" className="link">Lingua Duel</Link>
        <Link to="/profile" className="nick link">{nickname ? `@${nickname}` : ''} ⚙️</Link>
      </div>
      <main>
        <Outlet /> {/* ← тут з’явиться Home / Game / Result */}
      </main>
    </div>
  );
}
