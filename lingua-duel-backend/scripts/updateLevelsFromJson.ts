// scripts/updateLevelsFromJson.ts
import { PrismaClient, CEFRLevel } from "@prisma/client";
import * as fs from "fs";
import * as path from "path";

const prisma = new PrismaClient();

const DATA_DIR = path.resolve(process.cwd(), "data");
const DRY_RUN = !process.argv.includes("--apply");
const INSERT_MISSING = process.argv.includes("--insert-missing");

type WordJson = {
  langFrom: string;
  langTo: string;
  textFrom: string;
  textTo?: string;
  textToCorrect?: string;
  level?: string;
};

const toLevel = (v?: string | null): CEFRLevel | null => {
  if (!v) return null;
  const s = v.trim().toUpperCase();
  if (s === "A1" || s === "A2" || s === "B1" || s === "B2" || s === "C1" || s === "C2") {
    return s as CEFRLevel;
  }
  return null;
};

const levelFromFilename = (filename: string): CEFRLevel | null => {
  const m = filename.toUpperCase().match(/(^|[_\-.])(A1|A2|B1|B2|C1|C2)([_\-.]|$)/);
  return m ? (m[2] as CEFRLevel) : null;
};

async function main() {
  if (!fs.existsSync(DATA_DIR)) {
    console.error("data/ folder not found:", DATA_DIR);
    process.exit(1);
  }

  const files = fs.readdirSync(DATA_DIR).filter((f) => f.endsWith(".json"));
  if (files.length === 0) {
    console.log("No JSON files in data/.");
    return;
  }

  let scanned = 0;
  let toUpdate = 0;
  let updated = 0;
  let notFound = 0;
  let skippedBad = 0;
  const missingItems: Array<WordJson & { resolvedLevel?: CEFRLevel }> = [];

  console.log(`Found ${files.length} JSON files in data/`);

  for (const fname of files) {
    const full = path.join(DATA_DIR, fname);
    let raw: string;
    try {
      raw = fs.readFileSync(full, "utf8");
    } catch (e) {
      console.error("Failed to read file:", fname, e);
      continue;
    }

    let arr: unknown;
    try {
      arr = JSON.parse(raw);
    } catch (e) {
      console.error("Failed to parse JSON:", fname, e);
      continue;
    }

    if (!Array.isArray(arr)) {
      console.warn("Expected array in file, skipping:", fname);
      continue;
    }

    const lvlFromFile = levelFromFilename(fname);

    for (const item of arr as WordJson[]) {
      scanned++;

      const langFrom = (item.langFrom || "").trim();
      const langTo = (item.langTo || "").trim();
      const textFrom = (item.textFrom || "").trim();
      const textTo = (item.textToCorrect ?? item.textTo ?? "").trim();

      const lvl = lvlFromFile;
      if (!lvl) {
        // file does not provide level, and filename has no level token
        skippedBad++;
        continue;
      }

      // Primary exact match
      const whereExact: any = { langFrom, langTo, textFrom };
      if (textTo) whereExact.textToCorrect = textTo;

      let word = await prisma.word.findFirst({
        where: whereExact,
        select: { id: true, level: true },
      });

      // Fallback: ignore textToCorrect if not matched
      if (!word && textTo) {
        const { textToCorrect: _omit, ...withoutTextTo } = whereExact;
        word = await prisma.word.findFirst({
          where: withoutTextTo,
          select: { id: true, level: true },
        });
      }

      if (!word) {
        notFound++;
        missingItems.push({ ...item, resolvedLevel: lvl });
        continue;
      }

      if (word.level !== lvl) {
        toUpdate++;
        if (!DRY_RUN) {
          await prisma.word.update({
            where: { id: word.id },
            data: { level: lvl },
          });
          updated++;
        }
      }
    }
  }

  console.log("----- Summary -----");
  console.log("Scanned items:", scanned);
  console.log("To update:", toUpdate);
  console.log("Not found in DB:", notFound);
  console.log("Skipped (no level in source):", skippedBad);
  if (DRY_RUN) {
    console.log("Dry-run mode: no changes applied. Run with --apply to write changes.");
  } else {
    console.log("Updated records:", updated);
  }

  // Write report with missing items
  const reportPath = path.join(DATA_DIR, "missing_words.json");
  try {
    fs.writeFileSync(reportPath, JSON.stringify(missingItems, null, 2), "utf8");
    console.log("Missing items report written to:", reportPath);
    if (missingItems[0]) {
      console.log("First missing example:", missingItems[0]);
    }
  } catch (e) {
    console.error("Failed to write missing_words.json:", e);
  }

  // Optional insert of missing words
  if (!DRY_RUN && INSERT_MISSING && missingItems.length > 0) {
    console.log("Inserting missing words into DB...");
    let inserted = 0;
    for (const m of missingItems) {
      const langFrom = (m.langFrom || "").trim();
      const langTo = (m.langTo || "").trim();
      const textFrom = (m.textFrom || "").trim();
      const textToCorrect = (m.textToCorrect ?? m.textTo ?? "").trim();
      const lvl = toLevel(m.level) ?? m.resolvedLevel ?? CEFRLevel.B1;

      if (!langFrom || !langTo || !textFrom || !lvl) continue;

      await prisma.word.create({
        data: {
          langFrom,
          langTo,
          textFrom,
          textToCorrect,
          level: lvl,
        },
      });
      inserted++;
    }
    console.log("Inserted new words:", inserted);
  }
}

main()
  .catch((e) => {
    console.error("Script failed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });