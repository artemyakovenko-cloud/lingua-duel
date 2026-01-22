import { PrismaClient } from "@prisma/client";
const prisma = new PrismaClient();

async function main() {
  const rows = await prisma.$queryRawUnsafe(`
    SELECT 
      "langFrom", 
      "langTo", 
      "textFrom", 
      "textToCorrect", 
      "level", 
      COUNT(*) AS cnt
    FROM "Word"
    GROUP BY "langFrom", "langTo", "textFrom", "textToCorrect", "level"
    HAVING COUNT(*) > 1
    ORDER BY cnt DESC;
  `);

  console.table(rows as any[]);
}

main().finally(() => prisma.$disconnect());