import { PrismaClient } from '@prisma/client';
import fs from 'node:fs';

const prisma = new PrismaClient();

function toCsvRow(cells: (string | number | null | undefined)[]) {
  return cells
    .map((c) => {
      const s = (c ?? '').toString();
      // простий ескейп; для лапок подвоюємо
      if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
      return s;
    })
    .join(',');
}

async function main() {
  const out = ['id,langFrom,langTo,textFrom,textToCorrect,level']; // хедер
  let skip = 0;
  const take = 1000;

  while (true) {
    const batch = await prisma.word.findMany({
      select: { id: true, langFrom: true, langTo: true, textFrom: true, textToCorrect: true, level: true },
      skip, take,
      orderBy: { createdAt: 'asc' },
    });
    if (batch.length === 0) break;
    for (const w of batch) {
      out.push(
        toCsvRow([w.id, w.langFrom, w.langTo, w.textFrom, w.textToCorrect, w.level ?? ''])
      );
    }
    skip += batch.length;
  }

  fs.writeFileSync('words_export.csv', out.join('\n'), 'utf8');
  console.log(`Exported ${skip} rows -> words_export.csv`);
}

main().finally(() => prisma.$disconnect());