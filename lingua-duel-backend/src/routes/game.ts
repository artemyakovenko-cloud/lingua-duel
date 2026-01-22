import { FastifyPluginAsync } from "fastify";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { CEFRLevel, Prisma } from "@prisma/client";

const ROUNDS = 10;
const TIMER_MS = 7500;

const isCEFR = (v: string): v is keyof typeof CEFRLevel =>
  ["A1", "A2", "B1", "B2", "C1", "C2"].includes(v);

// utils
const shuffle = <T>(arr: T[]) => [...arr].sort(() => Math.random() - 0.5);
const sampleN = <T>(arr: T[], n: number) => shuffle(arr).slice(0, n);

export const gameRoutes: FastifyPluginAsync = async (app) => {
  /**
   * START
   * body: { userId, mode, level?, from?, to? }
   */
  app.post("/start", async (req, reply) => {
    const schema = z.object({
      userId: z.string().uuid(),
      mode: z.enum(["mcq", "typein", "mixed"]).default("mcq"),
      level: z.string().optional(),
      from: z.string().min(2).max(5).optional(),
      to: z.string().min(2).max(5).optional(),
    });

    const {
      userId,
      mode,
      level,
      from = "en",
      to = "uk",
    } = schema.parse(req.body);

    const langFrom = from.toLowerCase();
    const langTo = to.toLowerCase();

    // нормалізуємо рівень до enum
    const LVL = (level ?? "B1").toUpperCase() as any; // CEFRLevel у Prisma: 'A1'|'A2'|...

    // 0. Якщо вже є незавершена гра для цього юзера — повертаємо її
    const existing = await prisma.game.findFirst({
      where: {
        userId,
        finishedAt: null,
        langFrom: langFrom,
        langTo: langTo,
        mode,
      },
      include: { roundsRel: { include: { word: true } } },
    });

    // Insert game variable declaration before using it
    let game: { id: string } | undefined;

    if (existing) {
      if (existing.roundsRel.length > 0) {
        const payload = await Promise.all(
          existing.roundsRel.map(async (r) => {
            const w = r.word!;
            const choices =
              mode !== "typein"
                ? await prisma.word
                    .findMany({
                      where: {
                        langFrom: w.langFrom,
                        langTo: w.langTo,
                        NOT: { id: w.id },
                      },
                      select: { textToCorrect: true },
                      take: 64,
                    })
                    .then((arr) => {
                      const distractors = arr
                        .map((o) => o.textToCorrect)
                        .filter((t) => t && t !== w.textToCorrect)
                        .slice(0, 3);
                      return [w.textToCorrect, ...distractors].sort(
                        () => Math.random() - 0.5
                      );
                    })
                : undefined;

            return {
              roundId: r.id,
              word: {
                id: w.id,
                from: w.textFrom,
                to: w.textToCorrect,
                langFrom: w.langFrom,
                langTo: w.langTo,
                level: w.level,
              },
              choices,
            };
          })
        );

        return reply.send({
          gameId: existing.id,
          from: langFrom,
          to: langTo,
          rounds: payload,
          timerMs: TIMER_MS,
          level: existing.level,
        });
      } else {
        // active game exists but has no rounds — will create rounds for it
        game = { id: existing.id };
        app.log.warn(
          { gameId: game.id },
          "active game exists but has no rounds — will create rounds"
        );
      }
    }

    // 0) підрахунок для діагностики
    const [countExact, countAny] = await Promise.all([
      prisma.word.count({ where: { langFrom, langTo, level: LVL } }),
      prisma.word.count({ where: { langFrom, langTo } }),
    ]);
    req.log.info(
      { from: langFrom, to: langTo, level: LVL, countExact, countAny },
      "words availability"
    );

    // 1) primary: (from,to,level)
    const allWords = await prisma.word.findMany({
      where: { langFrom, langTo, level: LVL },
      select: {
        id: true,
        textFrom: true,
        textToCorrect: true,
        langFrom: true,
        langTo: true,
        level: true,
      },
    });
    let pool = sampleN(allWords, Math.min(allWords.length, ROUNDS * 8));

    // 2) fallback: ANY level для цієї пари мов
    if (pool.length < 4) {
      const anyWords = await prisma.word.findMany({
        where: { langFrom, langTo },
        take: ROUNDS * 8,
        orderBy: { createdAt: "desc" },
      });
      pool = shuffle(anyWords);
    }

    // якщо навіть тут <4 — вже справді замало
    if (pool.length < 4 && mode !== "typein") {
      return reply
        .code(400)
        .send({ error: "Not enough words for this language pair." });
    }
    if (pool.length < 1 && mode === "typein") {
      return reply
        .code(400)
        .send({ error: "Not enough words for this language pair." });
    }

    const picked = pool.slice(0, Math.min(ROUNDS, pool.length));

    // скільки вгадає бот
    const botCorrectCount = Math.min(
      Math.max(0, picked.length),
      Math.floor(Math.random() * 7) + 4
    );

    // гарантуємо, що level завжди має коректне значення
    const lvlFromReq = LVL; // що прийшло з фронта
    const safeLevel: CEFRLevel =
      countExact > 0 && isCEFR(lvlFromReq)
        ? (lvlFromReq as CEFRLevel)
        : CEFRLevel.B1;

    // логування для перевірки: що прийшло vs що запишемо
    if (!isCEFR(lvlFromReq)) {
      app.log.warn(
        { lvlFromReq },
        "LVL from request is not a valid CEFR value — will fallback to B1"
      );
    }
    if (isCEFR(lvlFromReq) && safeLevel !== (lvlFromReq as CEFRLevel)) {
      app.log.warn(
        { lvlFromReq, safeLevel, countExact },
        "LVL overridden by fallback despite being CEFR"
      );
    }
    if (safeLevel === CEFRLevel.B1 && lvlFromReq !== "B1") {
      app.log.warn(
        { lvlFromReq, countExact },
        "Using fallback B1 because countExact <= 0 or invalid LVL"
      );
    }

    if (!game) {
      try {
        game = await prisma.game.create({
          data: {
            userId,
            mode,
            level: safeLevel,
            langFrom: langFrom,
            langTo: langTo,
            playerScore: 0,
            botScore: 0,
            botCorrectCount,
            startedAt: new Date(),
          },
          select: { id: true },
        });
        app.log.info({ gameId: game.id }, "game created");
      } catch (e: any) {
        // If there is a unique index on userId (e.g., partial unique for active games),
        // a parallel /start can throw P2002. Reuse the active game in that case.
        if (e?.code === "P2002" || e?.name === "PrismaClientKnownRequestError") {
          const existingActive = await prisma.game.findFirst({
            where: {
              userId,
              finishedAt: null,
              langFrom: langFrom,
              langTo: langTo,
              mode,
            },
            select: { id: true },
          });
          if (existingActive) {
            game = existingActive;
            app.log.warn(
              { gameId: game.id },
              "race detected: reused existing active game"
            );
          } else {
            throw e;
          }
        } else {
          throw e;
        }
      }
    }
    // If another parallel /start already created rounds for this game — reuse them
    const already = await prisma.round.findMany({
      where: { gameId: game.id },
      include: { word: true },
      orderBy: { id: "asc" },
    });
    if (already.length > 0) {
      const payloadFromExisting = await Promise.all(
        already.map(async (r) => {
          const w = r.word!;
          const choices =
            mode !== "typein"
              ? await prisma.word
                  .findMany({
                    where: {
                      langFrom: w.langFrom,
                      langTo: w.langTo,
                      NOT: { id: w.id },
                    },
                    select: { textToCorrect: true },
                    take: 64,
                  })
                  .then((arr) => {
                    const distractors = arr
                      .map((o) => o.textToCorrect)
                      .filter((t) => t && t !== w.textToCorrect)
                      .slice(0, 3);
                    return [w.textToCorrect, ...distractors].sort(
                      () => Math.random() - 0.5
                    );
                  })
              : undefined;

          return {
            roundId: r.id,
            word: {
              id: w.id,
              from: w.textFrom,
              to: w.textToCorrect,
              langFrom: w.langFrom,
              langTo: w.langTo,
              level: w.level,
            },
            choices,
          };
        })
      );

      return reply.send({
        gameId: game.id,
        from: langFrom,
        to: langTo,
        rounds: payloadFromExisting,
        timerMs: TIMER_MS,
        level: safeLevel,
      });
    }
    // створюємо Round
    const roundsRows = await Promise.all(
      picked.map((w) =>
        prisma.round.create({
          data: { gameId: game.id, wordId: w.id, correct: false, timeMs: 0 },
        })
      )
    );

    // варіанти

    async function buildChoices(wordId: string, correct: string) {
      const cur = picked.find((w) => w.id === wordId)!;
      const others = await prisma.word.findMany({
        where: {
          langFrom: cur.langFrom,
          langTo: cur.langTo,
          NOT: { id: wordId },
        },
        select: { textToCorrect: true },
        take: 64,
      });
      const distractors = sampleN(
        others.map((o) => o.textToCorrect).filter((t) => t && t !== correct),
        3
      );
      return shuffle([correct, ...distractors]).slice(0, 4);
    }

    const payload = await Promise.all(
      roundsRows.map(async (r, i) => {
        const w = picked[i];
        const choices =
          mode !== "typein"
            ? await buildChoices(w.id, w.textToCorrect)
            : undefined;
        return {
          roundId: r.id,
          word: {
            id: w.id,
            from: w.textFrom,
            to: w.textToCorrect,
            langFrom: w.langFrom,
            langTo: w.langTo,
            level: w.level,
          },
          choices,
        };
      })
    );

    return reply.send({
      gameId: game.id,
      from: langFrom,
      to: langTo,
      rounds: payload,
      timerMs: TIMER_MS,
      level: safeLevel, // ← ПОВЕРТАЄМО, щоб побачити у фронті
    });
  });

  /**
   * ANSWER
   */
  app.post("/answer", async (req, res) => {
    const schema = z.object({
      gameId: z.string(),
      roundId: z.string(),
      mode: z.enum(["mcq", "typein"]),
      answer: z.string(),
      startedAt: z.number(),
    });
    const { roundId, mode, answer, startedAt } = schema.parse(req.body);

    const now = Date.now();
    const elapsed = now - startedAt;

    const round = await prisma.round.findUnique({
      where: { id: roundId },
      include: { word: true },
    });
    if (!round) return res.status(404).send({ error: "round not found" });

    const inTime = elapsed <= (TIMER_MS + 250); // allow small network slack
    let isCorrect = false;
    if (inTime) {
      const normalize = (s: string) => (s ?? '').normalize('NFC').trim().toLowerCase();
      isCorrect = normalize(answer) === normalize(round.word.textToCorrect);
    }

    await prisma.round.update({
      where: { id: roundId },
      data: {
        correct: isCorrect,
        answer: answer,
        timeMs: Math.min(elapsed, TIMER_MS),
      },
    });

    // --- simple bot simulation for frontend (optional if frontend simulates) ---
    const correctText = round.word.textToCorrect;
    const botIsRight = Math.random() < (mode === "mcq" ? 0.65 : 0.55);
    let botText = "";
    if (botIsRight) {
      botText = correctText;
    } else {
      // try to pick a wrong option (fallback to a small typo)
      const wrongTypos = (s: string) => {
        if (!s) return "";
        const i = Math.min(
          Math.max(0, Math.floor(Math.random() * s.length)),
          Math.max(0, s.length - 1)
        );
        return s.slice(0, i) + (s[i] || "") + s.slice(i + 1);
      };
      botText = wrongTypos(correctText);
    }
    const botPayload = {
      text: botText,
      isCorrect: botIsRight,
      points: botIsRight ? 1 : 0,
      timeMs: Math.min(
        60000,
        Math.max(400, Math.floor(elapsed * (0.7 + Math.random() * 0.6)))
      ),
    };
    const playerPayload = {
      text: answer,
      isCorrect,
      points: isCorrect ? 1 : 0,
      timeMs: Math.min(elapsed, 60000),
    };
    res.send({ player: playerPayload, bot: botPayload });
  });

  /**
   * FINISH
   */
  app.post("/finish", async (req, reply) => {
    console.log("--- FINISH HIT ---", req.body);
    // приймаємо або тільки gameId, або gameId + summary з фронтенда
    const schema = z
      .object({
        gameId: z.string(),
        summary: z
          .object({
            userPoints: z.number().optional(),
            botPoints: z.number().optional(),
            rounds: z
              .array(
                z.object({
                  roundId: z.string(),
                  player: z
                    .object({
                      points: z.number().optional(),
                      isCorrect: z.boolean().optional(),
                    })
                    .partial(),
                  bot: z
                    .object({
                      points: z.number().optional(),
                      isCorrect: z.boolean().optional(),
                    })
                    .partial(),
                })
              )
              .optional(),
          })
          .optional(),
      })
      .passthrough();

    const { gameId, summary } = schema.parse(req.body);

    // Якщо фронт дав зведення — скористаємося ним
    let userPointsFromSummary =
      summary?.userPoints ??
      (summary?.rounds
        ? summary.rounds.reduce(
            (acc, r) =>
              acc +
              (typeof r.player?.points === "number"
                ? r.player!.points
                : r.player?.isCorrect
                ? 1
                : 0),
            0
          )
        : undefined);

    let botPointsFromSummary =
      summary?.botPoints ??
      (summary?.rounds
        ? summary.rounds.reduce(
            (acc, r) =>
              acc +
              (typeof r.bot?.points === "number"
                ? r.bot!.points
                : r.bot?.isCorrect
                ? 1
                : 0),
            0
          )
        : undefined);

    const game = await prisma.game.findUnique({
      where: { id: gameId },
      include: { roundsRel: true },
    });
    if (!game) return reply.code(404).send({ error: "game not found" });

    const totalRounds = game.roundsRel.length || 10;

    const userPoints =
      userPointsFromSummary ?? game.roundsRel.filter((r) => r.correct).length;

    const botPoints =
      botPointsFromSummary ??
      Math.min(
        totalRounds,
        Math.max(
          0,
          (game as any).botCorrectCount ?? (game as any).botScore ?? 0
        )
      );

    await prisma.game.update({
      where: { id: gameId },
      data: {
        finishedAt: new Date(),
        playerScore: userPoints,
        botScore: botPoints,
      },
    });

    // upsert у таблицю score (якщо в тебе унікальний ключ по userId)
    // опційний запис у Score (не критичний для історії)
    try {
      await prisma.score.create({
        data: { userId: game.userId, points: userPoints },
      });
    } catch (e) {
      req.log?.warn({ err: e }, "score.create failed (non-critical)");
    }

    return reply.send({ userPoints, botPoints, win: userPoints > botPoints });
  });

  app.get("/game/:id", async (req, reply) => {
    try {
      const { id } = req.params as { id: string };

      const game = await prisma.game.findUnique({
        where: { id },
        // ⚠️ Використай реальну назву зв’язку на раунди — у тебе це `roundsRel`
        include: {
          roundsRel: {
            include: { word: true },
          } /* , user: true  // якщо треба */,
        },
      });

      if (!game) {
        return reply.code(404).send({ error: "game not found" });
      }

      // Рахунок: якщо збережений — беремо, інакше рахуємо по раундах
      const userPoints =
        (game as any).playerScore ??
        (game as any).userPoints ??
        game.roundsRel?.filter((r) => r.correct).length ??
        0;

      const botPoints =
        (game as any).botScore ??
        (game as any).botPoints ??
        (game as any).botCorrectCount ??
        0;

      // Якщо у Round є поля для промпту/правильної відповіді — підстав їх
      const rounds = Array.isArray(game.roundsRel)
        ? game.roundsRel.map((r: any) => ({
            roundId: r.id,
            prompt: r.word?.textFrom ?? r.word?.from ?? "", // слово з мови from
            correct: r.word?.textTo ?? r.word?.to ?? "", // правильна відповідь
            player: {
              text: r.answer ?? "",
              isCorrect: r.correct ?? undefined,
              points: r.correct ? 1 : 0,
              timeMs: r.timeMs ?? undefined,
            },
            bot: {
              text: "",
              isCorrect: undefined,
              points: 0,
              timeMs: undefined,
            },
            choices: undefined, // якщо зберігаєш варіанти — підстав тут
          }))
        : [];

      // Уніфікована відповідь для фронта
      return reply.send({
        gameId: game.id,
        from: (game as any).langFrom ?? (game as any).from ?? "",
        to: (game as any).langTo ?? (game as any).to ?? "",
        level: (game as any).level ?? null,
        mode: (game as any).mode ?? null, // 'mcq' | 'typein' | 'typing' | 'multiple-choice'
        userPoints,
        botPoints,
        rounds,
      });
    } catch (e: any) {
      req.log?.error(e);
      return reply
        .code(500)
        .send({ error: e?.message || "failed to load game" });
    }
  });
};
