import { PrismaClient } from "@prisma/client";
import fs from "fs";
import csv from "csv-parser";

const prisma = new PrismaClient();

async function main() {
  const results: any[] = [];
  fs.createReadStream("data/Word_rows_2310_updated.csv")
    .pipe(csv())
    .on("data", (data) => results.push(data))
    .on("end", async () => {
      console.log(`📥 Імпортуємо ${results.length} записів...`);

      for (const row of results) {
        await prisma.word.upsert({
          where: { id: row.id },
          update: {
            textFrom: row.textFrom,
            textToCorrect: row.textToCorrect,
            level: row.level,
          },
          create: {
            id: row.id,
            langFrom: row.langFrom,
            langTo: row.langTo,
            textFrom: row.textFrom,
            textToCorrect: row.textToCorrect,
            level: row.level,
          },
        });
      }

      console.log("✅ Імпорт завершено!");
      await prisma.$disconnect();
    });
}

main();