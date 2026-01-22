import { useEffect, useRef, useState, useMemo } from "react";
import { post } from "../lib/api";
import { useUser } from "../store/useUser";
import { useNavigate, useSearchParams } from "react-router-dom";
import { generateBotAnswer } from "../lib/botLogic";

type RoundPayload = {
  roundId: string;
  word: {
    id: string;
    from: string;
    to: string;
    langFrom?: string;
    langTo?: string;
  };
  choices?: string[];
};
type StartRes = {
  gameId: string;
  rounds: RoundPayload[];
  timerMs: number;
  from?: string;
  to?: string;
};

const langLabel: Record<string, string> = {
  en: "English",
  pl: "Polski",
  uk: "Українська",
};
const VALID_LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"] as const;
type Level = (typeof VALID_LEVELS)[number];

function normalizeLevel(raw: string | null): Level {
  const up = (raw || "").toUpperCase();
  return (VALID_LEVELS as readonly string[]).includes(up)
    ? (up as Level)
    : "B1";
}
function mapExternalModeToInternal(raw: string | null): "mcq" | "typein" {
  switch ((raw || "").toLowerCase()) {
    case "multiple-choice":
    case "mcq":
      return "mcq";
    case "typing":
    case "typein":
      return "typein";
    default:
      return "mcq";
  }
}
function humanModeLabel(m: "mcq" | "typein") {
  return m === "mcq" ? "MCQ" : "Type-in";
}
const norm = (s: string) => (s || "").trim().toLowerCase();
const asArray = <T,>(v: any): T[] => (Array.isArray(v) ? v : []);

// ---- гнучка нормалізація відповіді /game/start ----
function normalizeStartPayload(raw: any): {
  data: StartRes | null;
  error?: string;
} {
  if (!raw) return { data: null, error: "Empty response" };
  if (raw.error || raw.message)
    return { data: null, error: String(raw.error || raw.message) };

  const r = raw.data ?? raw;

  if (r?.error || r?.message)
    return { data: null, error: String(r.error || r.message) };

  const gameId = r.gameId ?? r.id ?? r.game?.id ?? r.gameID ?? null;
  const timerMs = r.timerMs ?? r.timer ?? r.timeLimitMs ?? 8000;

  const roundsRaw = r.rounds ?? r.game?.rounds ?? r.payload?.rounds ?? [];
  const rounds = asArray<any>(roundsRaw).map(
    (x: any, i: number): RoundPayload => {
      const roundId = x.roundId ?? x.id ?? `r${i + 1}`;
      const w = x.word ?? {
        id: x.wordId ?? x.id ?? `${i}`,
        from: x.wordFrom ?? x.from ?? x.prompt ?? "",
        to: x.wordTo ?? x.to ?? x.answer ?? "",
        langFrom: x.langFrom,
        langTo: x.langTo,
      };
      const choices = x.choices ?? x.options ?? x.variants ?? x.answers ?? [];
      return { roundId, word: w, choices };
    }
  );

  if (!gameId) return { data: null, error: "Missing gameId" };
  if (rounds.length === 0) return { data: null, error: "No rounds returned" };

  return {
    data: {
      gameId,
      rounds,
      timerMs,
      from: r.from ?? r.langFrom,
      to: r.to ?? r.langTo,
    },
  };
}

export default function Game() {
  const nav = useNavigate();
  const { userId } = useUser();
  const [params] = useSearchParams();

  // URL: /play?from=pl&to=uk&level=B1&mode=multiple-choice
  const from = (params.get("from") || "en").toLowerCase();
  const to = (params.get("to") || "uk").toLowerCase();
  const levelParam: Level = normalizeLevel(params.get("level"));
  const initialMode: "mcq" | "typein" = mapExternalModeToInternal(
    params.get("mode")
  );

  const [mode, setMode] = useState<"mcq" | "typein">(initialMode);
  const [data, setData] = useState<StartRes | null>(null);
  const [idx, setIdx] = useState(0);
  const [status, setStatus] = useState<
    "loading" | "playing" | "done" | "error"
  >("loading");
  const startTsRef = useRef<number>(0);
  const [bar, setBar] = useState(100);
  const [err, setErr] = useState<string | null>(null);
  const [activeLevel, setActiveLevel] = useState<Level>(levelParam);

  // локальні результати (для /result і /game/finish)
  type Answer = {
    text: string;
    isCorrect?: boolean;
    points?: number;
    timeMs?: number;
  };
  type RoundResult = {
    roundId: string;
    prompt: string;
    correct: string;
    player: Answer;
    bot: Answer;
    choices?: string[];
  };
  const [results, setResults] = useState<RoundResult[]>([]);
  const [userPoints, setUserPoints] = useState(0);
  const [botPoints, setBotPoints] = useState(0);

  // fallback-черга рівнів, якщо слів мало
  const fallbackLevels: Level[] = useMemo(() => {
    const order: Level[] = ["B1", "B2", "A2", "A1", "C1", "C2"];
    const startAt = order.indexOf(levelParam);
    if (startAt === -1) return order;
    return [order[startAt], ...order.filter((l) => l !== order[startAt])];
  }, [levelParam]);

  async function startGame(withLevel: Level) {
    setStatus("loading");
    setErr(null);
    const payload = { userId, mode, from, to, level: withLevel };
    const raw = await post("/game/start", payload);
    const norm = normalizeStartPayload(raw);
    return norm;
  }

  useEffect(() => {
    let cancelled = false;
  
    (async () => {
      try {
        let lastErr = "Invalid /game/start payload";
        for (const lvl of fallbackLevels) {
          const res = await startGame(lvl);
          if (cancelled) return;
  
          if (res.data) {
            setActiveLevel(lvl);
            setData(res.data);
            setIdx(0);
            setResults([]);
            setUserPoints(0);
            setBotPoints(0);
            startTsRef.current = Date.now();
            setBar(100);
            setStatus("playing");
            return;
          }
  
          lastErr = res.error || lastErr;
          const msg = (res.error || "").toLowerCase();
          if (msg.includes("not enough words")) continue;
          break;
        }
        setErr(lastErr);
        setStatus("error");
      } catch (e: any) {
        if (!cancelled) {
          setErr(e?.message || "Failed to start game");
          setStatus("error");
        }
      }
    })();
  
    return () => {
      cancelled = true;
    };
  }, [mode, userId, from, to, fallbackLevels]);

  // таймер прогресбару
  useEffect(() => {
    if (status !== "playing" || !data?.timerMs) return;
    const timer = setInterval(() => {
      const elapsed = Date.now() - startTsRef.current;
      const pct = Math.max(0, 100 - (elapsed / data.timerMs) * 100);
      setBar(pct);
      if (elapsed >= data.timerMs) handleAnswer(""); // time-out
    }, 100);
    return () => clearInterval(timer);
  }, [data?.timerMs, status]);

  const rounds = data?.rounds ?? [];
  const safeIdx = Math.min(Math.max(0, idx), Math.max(0, rounds.length - 1));
  const round = useMemo(() => rounds[safeIdx], [rounds, safeIdx]);

  if (status === "loading") return <div className="card">Loading…</div>;
  if (status === "error")
    return (
      <div className="card grid" style={{ gap: 12 }}>
        <h3>Couldn’t start the game</h3>
        <div style={{ opacity: 0.8, whiteSpace: "pre-wrap" }}>
          {err || "Unexpected error"}
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <button className="button" onClick={() => nav("/")}>
            Back Home
          </button>
        </div>
      </div>
    );
  if (!round)
    return (
      <div className="card grid" style={{ gap: 12 }}>
        <h3>No rounds available</h3>
        <div style={{ opacity: 0.8 }}>
          Try changing mode/level or start again.
        </div>
        <button className="button" onClick={() => nav("/")}>
          Back Home
        </button>
      </div>
    );

  async function handleAnswer(answer: string) {
    if (status !== "playing" || !data) return;
    const current = round;
    if (!current) return;

    const elapsedMs = Date.now() - startTsRef.current;
    const correctText = current.word.to;
    const userIsCorrect = norm(answer) === norm(correctText);
    const userPts = userIsCorrect ? 1 : 0;

    let apiRound: { player?: Answer; bot?: Answer } | null = null;
    try {
      const res = await post("/game/answer", {
        gameId: data.gameId,
        roundId: current.roundId,
        mode,
        answer,
        startedAt: startTsRef.current,
        elapsedMs,
        level: activeLevel,
      });
      if (res && (res.player || res.bot)) apiRound = res as any;
    } catch {}

    const player = {
      text: apiRound?.player?.text ?? answer,
      isCorrect: apiRound?.player?.isCorrect ?? userIsCorrect,
      points: apiRound?.player?.points ?? userPts,
      timeMs: apiRound?.player?.timeMs ?? elapsedMs,
    };

    // 👇 ось новий блок
    const bot =
      apiRound?.bot ??
      generateBotAnswer({
        mode,
        correctText,
        choices: current.choices,
        timerMs: data?.timerMs,
      });

    setResults((prev) => [
      ...prev,
      {
        roundId: current.roundId,
        prompt: current.word.from,
        correct: correctText,
        player,
        bot, // ⬅️
        choices: current.choices ?? [],
      },
    ]);

    setUserPoints((p) => p + (player.points ?? 0));
    setBotPoints((p) => p + (bot.points ?? 0));

    const isLast = idx >= rounds.length - 1;

    if (!isLast) {
      setIdx((i) => i + 1);
      startTsRef.current = Date.now();
      setBar(100);
    } else {
      // 🔥 передай актуальні дані, щоб точно збереглось 10 із 10
      await finishGame(
        [
          ...results,
          {
            roundId: current.roundId,
            prompt: current.word.from,
            correct: correctText,
            player,
            bot,
            choices: current.choices ?? [],
          },
        ],
        userPoints + (player.points ?? 0),
        botPoints + (bot.points ?? 0)
      );
    }
  }

  async function finishGame(
    finalResults: RoundResult[] = results,
    finalUserPoints: number = userPoints,
    finalBotPoints: number = botPoints
  ) {
    if (!data) return;
    setStatus("done");
    try {
      await post("/game/finish", {
        gameId: data.gameId,
        userId, // <-- added
        mode, // <-- added ('mcq' | 'typein')
        level: activeLevel, // <-- added
        from, // <-- added
        to, // <-- added
        summary: {
          userPoints: finalUserPoints,
          botPoints: finalBotPoints,
          rounds: finalResults,
        },
      });
    } catch {
      // не критично
    } finally {
      // removed sessionStorage.removeItem(START_LOCK_KEY);
    }
    nav("/result", {
      replace: true,
      state: {
        userPoints: finalUserPoints,
        botPoints: finalBotPoints,
        win: finalUserPoints > finalBotPoints,
        mode: mode === "mcq" ? "multiple-choice" : "typing",
        level: activeLevel,
        from,
        to,
        rounds: finalResults,
        gameId: data.gameId,
      },
    });
  }

  return (
    <div className="card grid">
      <div
        style={{
          display: "flex",
          gap: 12,
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <div style={{ display: "flex", gap: 12 }}>
          <button
            className="button"
            onClick={() => setMode("mcq")}
            disabled={mode === "mcq"}
          >
            MCQ
          </button>
          <button
            className="button"
            onClick={() => setMode("typein")}
            disabled={mode === "typein"}
          >
            Type-in
          </button>
        </div>
        <div style={{ opacity: 0.8, fontSize: 13 }}>
          Mode:{" "}
          <strong>
            {(langLabel[from] || from).toUpperCase()} →{" "}
            {(langLabel[to] || to).toUpperCase()} • {activeLevel} •{" "}
            {humanModeLabel(mode)}
          </strong>
        </div>
      </div>

      <div className="timer">
        <div style={{ width: `${bar}%` }} />
      </div>

      <div>
        <div style={{ opacity: 0.8, fontSize: 14 }}>
          Translate to {langLabel[to] || to}:
        </div>
        <h2 style={{ margin: "8px 0 4px" }}>{round.word.from}</h2>
      </div>

      {mode === "mcq" ? (
        <div className="choices">
          {(round.choices ?? []).map((c) => (
            <div key={c} className="choice" onClick={() => handleAnswer(c)}>
              {c}
            </div>
          ))}
        </div>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const input = e.currentTarget.elements.namedItem(
              "ans"
            ) as HTMLInputElement;
            const val = input.value;
            input.value = "";
            handleAnswer(val);
          }}
        >
          <input
            name="ans"
            autoFocus
            className="input"
            placeholder="type here..."
          />
        </form>
      )}
    </div>
  );
}
