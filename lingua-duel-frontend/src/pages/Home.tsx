import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useUser } from "../store/useUser";
import { useEffect, useMemo, useState } from "react";

const langs = [
  { code: "en", label: "English" },
  { code: "pl", label: "Polski" },
  { code: "uk", label: "Українська" },
];

type From = "en" | "pl";
type To = "uk";
type Level = "A1" | "A2" | "B1" | "B2" | "C1" | "C2" | "";
type Mode = "flashcards" | "multiple-choice" | "typing" | "";

const LEVEL_WEIGHTS: Record<Exclude<Level, "">, number> = {
  A1: 1,
  A2: 2,
  B1: 3,
  B2: 2,
  C1: 1,
  C2: 1,
};
const MODE_WEIGHTS: Record<Exclude<Mode, "">, number> = {
  flashcards: 2,
  typing: 3,
};
const LANG_PAIRS: Array<{ from: From; to: To; weight: number }> = [
  { from: "en", to: "uk", weight: 3 },
  { from: "pl", to: "uk", weight: 2 },
];

const CACHE_KEY = "home.auto.selection.v1";
const CACHE_MS = 10 * 60 * 1000; // 10 хв

function weightedPick<T extends string>(
  weights: Record<T, number>,
  rnd = Math.random
): T {
  const entries = Object.entries(weights) as Array<[T, number]>;
  const total = entries.reduce((s, [, w]) => s + w, 0);
  let r = rnd() * total;
  for (const [k, w] of entries) {
    r -= w;
    if (r <= 0) return k;
  }
  return entries[entries.length - 1][0];
}
function weightedPickFromArray<T extends { weight: number }>(
  arr: T[],
  rnd = Math.random
): T {
  const total = arr.reduce((s, it) => s + it.weight, 0);
  let r = rnd() * total;
  for (const it of arr) {
    r -= it.weight;
    if (r <= 0) return it;
  }
  return arr[arr.length - 1];
}

function LanguagePairSelect({
  from,
  to,
  onChange,
}: {
  from: string;
  to: string;
  onChange: (f: string, t: string) => void;
}) {
  return (
    <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
      <select
        className="input"
        value={from}
        onChange={(e) => onChange(e.target.value, to)}
      >
        {langs
          .filter((l) => l.code !== to)
          .map((l) => (
            <option key={l.code} value={l.code}>
              {l.label}
            </option>
          ))}
      </select>
      <span>→</span>
      <select
        className="input"
        value={to}
        onChange={(e) => onChange(from, e.target.value)}
      >
        {langs
          .filter((l) => l.code !== from)
          .map((l) => (
            <option key={l.code} value={l.code}>
              {l.label}
            </option>
          ))}
      </select>
    </div>
  );
}

export default function Home() {
  const { nickname, rename } = useUser();
  const [nick, setNick] = useState(nickname);
  const [editNick, setEditNick] = useState(false);

  const nav = useNavigate();
  const [params] = useSearchParams();

  const [from, setFrom] = useState<From>("en");
  const [to, setTo] = useState<To>("uk");
  const [level, setLevel] = useState<Level>("");
  const [mode, setMode] = useState<Mode>("");
  const [loading, setLoading] = useState(false);

  const seededRandom = useMemo(() => {
    const seedParam = params.get("seed");
    if (!seedParam) return Math.random;
    let seed = Array.from(seedParam).reduce(
      (s, c) => (s * 31 + c.charCodeAt(0)) >>> 0,
      2166136261
    );
    return () => {
      seed = (1664525 * seed + 1013904223) >>> 0;
      return (seed % 1_000_000) / 1_000_000;
    };
  }, [params]);

  function autoPick() {
    const urlFrom = params.get("from") as From | null;
    const urlTo = params.get("to") as To | null;
    const urlLevel = params.get("level") as Exclude<Level, ""> | null;
    const urlMode = params.get("mode") as Exclude<Mode, ""> | null;

    const pair =
      urlFrom && urlTo
        ? { from: urlFrom, to: urlTo, weight: 1 }
        : weightedPickFromArray(LANG_PAIRS, seededRandom);
    const pickedLevel =
      urlLevel && LEVEL_WEIGHTS[urlLevel]
        ? urlLevel
        : weightedPick(LEVEL_WEIGHTS, seededRandom);
    const pickedMode =
      urlMode && MODE_WEIGHTS[urlMode]
        ? urlMode
        : weightedPick(MODE_WEIGHTS, seededRandom);

    setFrom(pair.from);
    setTo(pair.to);
    setLevel(pickedLevel);
    setMode(pickedMode);
  }

  useEffect(() => {
    const raw = sessionStorage.getItem(CACHE_KEY);
    if (raw) {
      try {
        const { at, data } = JSON.parse(raw);
        if (Date.now() - at < CACHE_MS) {
          setFrom(data.from);
          setTo(data.to);
          setLevel(data.level);
          setMode(data.mode);
          return;
        }
      } catch {}
    }
    autoPick();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!level || !mode) return;
    const data = { from, to, level, mode };
    sessionStorage.setItem(CACHE_KEY, JSON.stringify({ at: Date.now(), data }));
  }, [from, to, level, mode]);

  const canPlay = !!from && !!to && !!level && !!mode;

  const handlePlay = () => {
    if (!canPlay || loading) return;
    setLoading(true);
    nav(`/play?from=${from}&to=${to}&level=${level}&mode=${mode}`, {
      replace: true,
    });
  };

  const { userId } = useUser();

  return (
    <div className="card grid" style={{ gap: 20 }}>
      {/* Верхня панель картки: справа маленький нікнейм (єдиний на екрані) */}
      <div
        className="flex items-center justify-between"
        style={{ display: "flex" }}
      >
        <div /> {/* заповнювач зліва, щоб нік був справа */}
        <button
          onClick={() => setEditNick((v) => !v)}
          title="Edit nickname"
          style={{
            background: "transparent",
            border: "none",
            color: "inherit",
            fontSize: 14,
            opacity: 0.8,
            cursor: "pointer",
          }}
        >
          @{nickname || "player_0y0jg6"}
        </button>
      </div>

      {/* Редактор ніка, відкривається тільки по кліку на маленький текст вище */}
      {editNick && (
        <div className="grid" style={{ gap: 8 }}>
          <input
            className="input"
            value={nick}
            onChange={(e) => setNick(e.target.value)}
            placeholder="your nickname"
          />
          <button
            className="button"
            onClick={() => {
              rename(nick);
              setEditNick(false);
            }}
          >
            Save
          </button>
        </div>
      )}

      <h3 style={{ fontSize: 22, textAlign: "center" }}>Ready to play?</h3>

      <div className="grid" style={{ gap: 8 }}>
        <h4>Choose language pair</h4>
        <LanguagePairSelect
          from={from}
          to={to}
          onChange={(f, t) => {
            if (f === t) return;
            setFrom(f as From);
            setTo(t as To);
          }}
        />
      </div>

      <div className="grid" style={{ gap: 8 }}>
        <h4>Choose level</h4>
        <select
          className="input"
          value={level}
          onChange={(e) => setLevel(e.target.value as Level)}
        >
          <option value="">Select CEFR level</option>
          <option value="A1">A1</option>
          <option value="A2">A2</option>
          <option value="B1">B1</option>
          <option value="B2">B2</option>
          <option value="C1">C1</option>
          <option value="C2">C2</option>
        </select>
      </div>

      <div className="grid" style={{ gap: 8 }}>
        <h4>Choose game mode</h4>
        <select
          className="input"
          value={mode}
          onChange={(e) => setMode(e.target.value as Mode)}
        >
          <option value="">Select mode</option>
          <option value="flashcards">Flashcards</option>
          <option value="typing">Typing</option>
          {/* <option value="multiple-choice">Multiple choice</option> */}
        </select>
      </div>

      {/* CTA */}
      <div
        style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 10 }}
      >
        <button
          className="button"
          onClick={handlePlay}
          disabled={!canPlay || loading}
          style={{
            flex: 1,
            fontSize: 20,
            padding: "14px 0",
            fontWeight: 600,
            background: "#007bff",
            color: "white",
            border: "none",
            borderRadius: 12,
            cursor: canPlay && !loading ? "pointer" : "not-allowed",
            opacity: canPlay && !loading ? 1 : 0.6,
          }}
        >
          {loading ? "Starting…" : "Start"}
        </button>
        <button
          className="button"
          type="button"
          onClick={() => autoPick()}
          style={{
            fontSize: 13,
            padding: "8px 10px",
            background: "transparent",
            border: "1px solid #ccc",
            borderRadius: 10,
            color: "#ddd",
            cursor: "pointer",
            flexShrink: 0,
          }}
        >
          Random
        </button>
      </div>
      <div style={{
        width: "100%",
        display: "flex",
        justifyContent: "space-between"
      }}>
        <Link
          to="/leaderboard"
          className="link"
          style={{ textAlign: "left", marginTop: 10 }}
        >
          View Leaderboard
        </Link>
        <Link
          to="/history"
          className="link"
          style={{ textAlign: "right", marginTop: 10 }}
        >
          View Game History
        </Link>
      </div>
    </div>
  );
}
