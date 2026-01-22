-- 1) зняти FK Round -> Game (назва може трохи відрізнятись; IF EXISTS страхує)
ALTER TABLE "Round" DROP CONSTRAINT IF EXISTS "Round_gameId_fkey";

-- 2) дропнути лише Game
DROP TABLE IF EXISTS "Game" CASCADE;

-- 3) створити Game за новою схемою (Word НЕ чіпаємо)
CREATE TABLE "Game" (
  "id"           TEXT        PRIMARY KEY,
  "userId"       TEXT        NOT NULL,
  "mode"         TEXT        NOT NULL,
  "level"        TEXT        NOT NULL,         -- CEFRLevel з Prisma буде збережений як TEXT
  "langFrom"     TEXT        NOT NULL,
  "langTo"       TEXT        NOT NULL,
  "playerScore"  INTEGER     NOT NULL DEFAULT 0,
  "botScore"     INTEGER     NOT NULL DEFAULT 0,
  "startedAt"    TIMESTAMPTZ,
  "finishedAt"   TIMESTAMPTZ,
  "durationMs"   INTEGER,
  "rounds"       JSONB,
  "createdAt"    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updatedAt"    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX "idx_games_user_created" ON "Game" ("userId", "createdAt" DESC);
CREATE INDEX "idx_games_created"      ON "Game" ("createdAt" DESC);

-- 4) повернути FK Round -> Game
ALTER TABLE "Round"
  ADD CONSTRAINT "Round_gameId_fkey"
  FOREIGN KEY ("gameId") REFERENCES "Game"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

-- 5) (опційно) тригер для updatedAt
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'set_updated_at') THEN
    CREATE OR REPLACE FUNCTION set_updated_at() RETURNS TRIGGER AS $BODY$
    BEGIN NEW."updatedAt" = NOW(); RETURN NEW; END;
    $BODY$ LANGUAGE plpgsql;
  END IF;
END$$;

DROP TRIGGER IF EXISTS "trg_game_updated_at" ON "Game";
CREATE TRIGGER "trg_game_updated_at"
BEFORE UPDATE ON "Game"
FOR EACH ROW EXECUTE FUNCTION set_updated_at();