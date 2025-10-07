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
