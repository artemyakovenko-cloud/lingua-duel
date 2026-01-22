import * as fs from "fs";
import * as path from "path";

const DATA_DIR = path.resolve(process.cwd(), "data");

type WordJson = {
  langFrom: string;
  langTo: string;
  textFrom: string;
  textTo?: string;
  textToCorrect?: string;
  level?: string;
};

async function main() {
  const files = fs.readdirSync(DATA_DIR).filter(f => f.endsWith(".json"));
  if (files.length === 0) {
    console.error("❌ У папці data/ немає JSON-файлів");
    process.exit(1);
  }

  console.log(`🔎 Знайдено ${files.length} JSON-файлів у ${DATA_DIR}`);

  let total = 0;
  let totalDupes = 0;

  // глобальний реєстр усіх ключів
  const globalMap = new Map<string, { file: string; line: number }>();
  const duplicates: Array<{ key: string; fileA: string; fileB: string }> = [];

  for (const file of files) {
    const full = path.join(DATA_DIR, file);
    const json = JSON.parse(fs.readFileSync(full, "utf8")) as WordJson[];

    const localMap = new Map<string, number>();
    let localDupes = 0;

    for (let i = 0; i < json.length; i++) {
      const w = json[i];
      const textFrom = (w.textFrom || "").trim().toLowerCase();
      const textTo = (w.textToCorrect ?? w.textTo ?? "").trim().toLowerCase();
      const langFrom = (w.langFrom || "").trim();
      const langTo = (w.langTo || "").trim();

      const key = `${langFrom}|${langTo}|${textFrom}|${textTo}`;

      if (localMap.has(key)) {
        localDupes++;
      } else {
        localMap.set(key, i);
      }

      // глобальні дублікати (між різними файлами)
      if (globalMap.has(key)) {
        const first = globalMap.get(key)!;
        duplicates.push({ key, fileA: first.file, fileB: file });
      } else {
        globalMap.set(key, { file, line: i });
      }

      total++;
    }

    if (localDupes > 0) {
      console.log(`⚠️ У файлі ${file} знайдено ${localDupes} локальних дублів`);
      totalDupes += localDupes;
    }
  }

  console.log("—".repeat(60));
  if (totalDupes === 0 && duplicates.length === 0) {
    console.log("✅ У всіх JSON-файлах дублів не знайдено");
  } else {
    console.log(`📊 Загалом знайдено ${totalDupes} локальних дублів і ${duplicates.length} глобальних.`);
    if (duplicates.length > 0) {
      const reportPath = path.join(DATA_DIR, "json_duplicates_report.json");
      fs.writeFileSync(reportPath, JSON.stringify(duplicates, null, 2), "utf8");
      console.log(`📝 Деталі збережено у ${reportPath}`);
    }
  }

  console.log(`📚 Перевірено записів загалом: ${total}`);
}

main().catch(e => {
  console.error("❌ Помилка:", e);
  process.exit(1);
});