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
import Profile from './pages/Profile';

const router = createBrowserRouter([
  { path: '/', element: <App />, children: [
    { index: true, element: <Home /> },
    { path: 'play', element: <Game /> },
    { path: 'result', element: <Result /> },
    { path: 'profile', element: <Profile /> },
    { path: 'leaderboard', element: <Leaderboard /> }
  ]},
  { path: '*', element: <NotFound /> }
]);

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode><RouterProvider router={router} /></React.StrictMode>
);
