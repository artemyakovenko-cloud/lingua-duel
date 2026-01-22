BEGIN;

WITH d AS (
  SELECT id,
         ROW_NUMBER() OVER (
           PARTITION BY langFrom, langTo, textFrom, textToCorrect, level
           ORDER BY "createdAt", id
         ) AS rn
  FROM "Word"
)
DELETE FROM "Word" w
USING d
WHERE w.id = d.id
  AND d.rn > 1;

COMMIT;