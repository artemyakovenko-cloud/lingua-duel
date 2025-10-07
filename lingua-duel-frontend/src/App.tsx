import { Outlet, Link } from 'react-router-dom';
import { useUser } from './store/useUser';

export default function App() {
  const { nickname } = useUser();
  return (
    <div className="container">
      <div className="header">
        <Link to="/" className="link">Lingua Duel</Link>
        <div className="nick">{nickname ? `@${nickname}` : ''}</div>
      </div>
      <Outlet />
    </div>
  );
}
