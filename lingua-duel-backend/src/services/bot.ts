import { prisma } from '../lib/prisma.js';

export async function chooseWords(n: number, level?: string) {
  const where: any = { langFrom: 'en', langTo: 'uk' };
  if (level) where.level = level;
  // беремо трохи більше і тасуємо, щоб не падати на малій вибірці
  const words = await prisma.word.findMany({ where, take: n * 8 });
  const shuffled = words.sort(() => Math.random() - 0.5);
  const picked: typeof words = [] as any;
  const ids = new Set();
  for (const w of shuffled) {
    if (!ids.has(w.id) && picked.length < n) {
      ids.add(w.id);
      picked.push(w);
    }
  }
  return picked;
}

export async function mcqChoices(word: { id: string; textToCorrect: string; level?: string }) {
  const distractors = await prisma.word.findMany({
    where: { langFrom: 'en', langTo: 'uk', id: { not: word.id } },
    take: 40
  });
  const pool = distractors.map((w) => w.textToCorrect).filter((t) => t !== word.textToCorrect);
  const shuffled = pool.sort(() => Math.random() - 0.5);
  const opts = [word.textToCorrect, ...shuffled.slice(0, 3)];
  return opts.sort(() => Math.random() - 0.5);
}
