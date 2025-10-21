import { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useUser } from '../store/useUser';

export default function UserInfo() {
  const nav = useNavigate();
  const { nickname, rename } = useUser();
  const [nick, setNick] = useState(nickname || '');
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [ok, setOk] = useState(false);

  // простенька валідація
  const valid = useMemo(() => {
    const v = nick.trim();
    if (v.length < 3 || v.length > 24) return false;
    // латиниця/цифри/підкреслення/крапка/дефіс
    return /^[a-zA-Z0-9._-]+$/.test(v);
  }, [nick]);

  async function onSave() {
    if (!valid || saving) return;
    try {
      setSaving(true);
      setErr(null);
      await rename(nick.trim()); // якщо rename sync — теж ок
      setOk(true);
      setTimeout(() => nav(-1), 600); // м’яко повертаємося назад
    } catch (e: any) {
      setErr(e?.message || 'Не вдалось зберегти');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="card" style={{ maxWidth: 520, margin: '40px auto', padding: 20 }}>
      <button onClick={() => nav(-1)} style={{ background: 'transparent', border: 0, opacity: .7, cursor: 'pointer' }}>
        ← Back
      </button>

      <h2 style={{ marginTop: 8 }}>User info</h2>
      <p style={{ opacity: .7, marginTop: 4 }}>Change your nickname</p>

      <div className="grid" style={{ gap: 8, marginTop: 16 }}>
        <label className="text-sm" htmlFor="nick">Nickname</label>
        <input
          id="nick"
          className="input"
          value={nick}
          onChange={(e) => setNick(e.target.value)}
          placeholder="your nickname"
          autoFocus
        />
        <div style={{ fontSize: 12, opacity: .7 }}>
          3–24 символи, латиниця/цифри, <code>._-</code> дозволені
        </div>

        <button
          className="button"
          onClick={onSave}
          disabled={!valid || saving || nick.trim() === (nickname || '').trim()}
          style={{
            marginTop: 8,
            fontWeight: 600,
            padding: '12px 0',
            opacity: (!valid || saving || nick.trim() === (nickname || '').trim()) ? .6 : 1
          }}
        >
          {saving ? 'Saving…' : 'Save'}
        </button>

        {err && <div style={{ color: '#ff6b6b', fontSize: 14 }}>{err}</div>}
        {ok && <div style={{ color: '#28a745', fontSize: 14 }}>Saved ✓</div>}
      </div>
    </div>
  );
}