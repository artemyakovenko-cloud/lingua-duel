SELECT w.*
FROM "Word" w
JOIN (
  SELECT langFrom, langTo, textFrom, textToCorrect, level
  FROM "Word"
  GROUP BY langFrom, langTo, textFrom, textToCorrect, level
  HAVING COUNT(*) > 1
) d
USING (langFrom, langTo, textFrom, textToCorrect, level)
ORDER BY langFrom, langTo, textFrom, textToCorrect, level, "createdAt", id;