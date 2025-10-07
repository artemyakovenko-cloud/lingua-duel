function levenshtein(a: string, b: string) {
  const an = a ? a.length : 0; const bn = b ? b.length : 0;
  if (an === 0) return bn; if (bn === 0) return an;
  const matrix: number[][] = Array.from({ length: bn + 1 }, (_, i) => [i, ...Array(an).fill(0)]);
  for (let j = 0; j <= an; j++) (matrix[0] as any)[j] = j;
  for (let i = 1; i <= bn; i++) {
    for (let j = 1; j <= an; j++) {
      const cost = b.charCodeAt(i - 1) === a.charCodeAt(j - 1) ? 0 : 1;
      (matrix[i] as any)[j] = Math.min(
        (matrix[i - 1] as any)[j] + 1,
        (matrix[i] as any)[j - 1] + 1,
        (matrix[i - 1] as any)[j - 1] + cost
      );
    }
  }
  return matrix[bn][an];
}

export function checkTypeIn(answerRaw: string, correctRaw: string) {
  const answer = answerRaw.trim().toLowerCase();
  const correct = correctRaw.trim().toLowerCase();
  if (answer === correct) return true;
  const dist = levenshtein(answer, correct);
  const tol = correct.length <= 4 ? 0 : correct.length <= 7 ? 1 : 2;
  return dist <= tol;
}