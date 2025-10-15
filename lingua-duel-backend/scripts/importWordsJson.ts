import { PrismaClient, CEFRLevel } from '@prisma/client';
import fs from 'node:fs';
import path from 'node:path';

const prisma = new PrismaClient();

type Row = {
  langFrom: string;
  langTo: string;
  textFrom: string;
  textToCorrect: string;
  level: string; // "A1".."C2"
};

function toKey(r: Row) {
  return `${r.langFrom.toLowerCase()}|${r.langTo.toLowerCase()}|${r.textFrom.trim()}|${r.textToCorrect.trim()}`;
}

function asLevel(v: string): CEFRLevel {
  const u = v.trim().toUpperCase();
  const ok = ['A1','A2','B1','B2','C1','C2'] as const;
  if ((ok as readonly string[]).includes(u)) return u as CEFRLevel;
  throw new Error(`Invalid CEFR level: ${v}`);
}

async function main() {
  const fileArg = process.argv[2];
  const dryRun = process.argv.includes('--dry');
  if (!fileArg) {
    console.error('Usage: pnpm tsx scripts/importWordsJson.ts data/en_uk_A1.json [--dry]');
    process.exit(1);
  }
  const filePath = path.resolve(fileArg);
  const raw = fs.readFileSync(filePath, 'utf8');
  const items: Row[] = JSON.parse(raw);

  // 1) нормалізуємо вхідні дані та робимо ключі
  const incoming = items.map((r) => ({
    langFrom: r.langFrom.toLowerCase(),
    langTo: r.langTo.toLowerCase(),
    textFrom: r.textFrom.trim(),
    textToCorrect: r.textToCorrect.trim(),
    level: asLevel(r.level),
  }));

  // 2) будуємо OR-фільтр для пошуку існуючих (батчами, щоб не переборщити з розміром запиту)
  const BATCH = 200;
  const existingByKey = new Map<string, { id: string; level: CEFRLevel }>();

  for (let i = 0; i < incoming.length; i += BATCH) {
    const slice = incoming.slice(i, i + BATCH);
    const or = slice.map((r) => ({
      langFrom: r.langFrom,
      langTo: r.langTo,
      textFrom: r.textFrom,
      textToCorrect: r.textToCorrect,
    }));
    const found = await prisma.word.findMany({
      where: { OR: or },
      select: { id: true, langFrom: true, langTo: true, textFrom: true, textToCorrect: true, level: true },
    });
    for (const f of found) {
      const key = `${f.langFrom}|${f.langTo}|${f.textFrom}|${f.textToCorrect}`;
      existingByKey.set(key, { id: f.id, level: f.level as CEFRLevel });
    }
  }

  // 3) розділяємо: нові vs існуючі (можливо з іншим рівнем)
  const toCreate: Row[] = [];
  const toUpdate: { id: string; newLevel: CEFRLevel }[] = [];

  for (const r of incoming) {
    const key = toKey(r);
    const ex = existingByKey.get(key);
    if (!ex) {
      toCreate.push(r);
    } else if (ex.level !== r.level) {
      toUpdate.push({ id: ex.id, newLevel: r.level });
    }
  }

  // 4) dry-run — просто показати підсумок
  console.log(`Total in file: ${incoming.length}`);
  console.log(`Existing:       ${existingByKey.size}`);
  console.log(`To create:      ${toCreate.length}`);
  console.log(`To update lvl:  ${toUpdate.length}`);

  if (dryRun) {
    console.log('Dry-run: no DB writes.');
    await prisma.$disconnect();
    return;
  }

  // 5) створюємо нові (батчем) — skipDuplicates про всяк випадок
  //    (працює завдяки @@unique([...]) у моделі)
  if (toCreate.length) {
    const data = toCreate.map((r) => ({
      langFrom: r.langFrom,
      langTo: r.langTo,
      textFrom: r.textFrom,
      textToCorrect: r.textToCorrect,
      level: r.level,
      distractors: [], // за потреби
    }));
    // createMany має ліміт по розміру — теж підемо батчами
    for (let i = 0; i < data.length; i += BATCH) {
      const chunk = data.slice(i, i + BATCH);
      await prisma.word.createMany({ data: chunk, skipDuplicates: true });
    }
  }

  // 6) оновлюємо рівні там, де відрізняються
  for (let i = 0; i < toUpdate.length; i += BATCH) {
    const chunk = toUpdate.slice(i, i + BATCH);
    await Promise.all(
      chunk.map((u) =>
        prisma.word.update({
          where: { id: u.id },
          data: { level: u.newLevel },
        })
      )
    );
  }

  console.log('Done.');
  await prisma.$disconnect();
}

main().catch(async (e) => {
  console.error(e);
  await prisma.$disconnect();
  process.exit(1);
});