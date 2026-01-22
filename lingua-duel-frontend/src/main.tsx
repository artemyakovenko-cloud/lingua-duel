import React from 'react';
import ReactDOM from 'react-dom/client';
import { createBrowserRouter, RouterProvider } from 'react-router-dom';

import App from './App';
import Game from './pages/Game';
import Result from './pages/Result';
import Home from './pages/Home';
import MyGames from './pages/MyGames';
import Leaderboard from './pages/Leaderboard';
import './styles.css';
import './styles/global.css';


// Frontend router
const router = createBrowserRouter([
  {
    path: '/',
    element: <App />, // App should render <Outlet/>
    children: [
      { index: true, element: <Home /> },
      { path: 'play', element: <Game /> },
      { path: 'result', element: <Result /> },
      { path: 'result/:gameId', element: <Result /> },
      { path: 'game/:gameId', element: <Result /> },
      { path: 'history', element: <MyGames /> },
      { path: 'leaderboard', element: <Leaderboard /> },
    ],
  },
]);

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <RouterProvider router={router} />
  </React.StrictMode>
);
