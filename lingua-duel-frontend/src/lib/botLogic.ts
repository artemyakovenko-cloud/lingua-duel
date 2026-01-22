// src/lib/botLogic.ts

// 🔹 допоміжні утиліти
const norm = (s: string) => (s || '').trim().toLowerCase();
const rand = (min: number, max: number) =>
  Math.floor(Math.random() * (max - min + 1)) + min;

const pickWrong = (choices: string[], correct: string) => {
  const wrongs = choices.filter((c) => norm(c) !== norm(correct));
  return wrongs.length ? wrongs[Math.floor(Math.random() * wrongs.length)] : '';
};

const typo = (s: string) => {
  if (!s) return '';
  const ops = ['swap', 'delete', 'replace', 'insert'] as const;
  const op = ops[rand(0, ops.length - 1)];
  const i = rand(0, Math.max(0, s.length - 1));
  const isLatin = /[a-z]/i.test(s);
  const alphabet = isLatin
    ? 'abcdefghijklmnopqrstuvwxyz'
    : 'абвгґдежзийіїклмнопрстуфхцчшщьюя';
  switch (op) {
    case 'swap':
      if (s.length < 2) return s;
      if (i >= s.length - 1) return s;
      return s.slice(0, i) + s[i + 1] + s[i] + s.slice(i + 2);
    case 'delete':
      return s.slice(0, i) + s.slice(i + 1);
    case 'replace':
      return s.slice(0, i) + alphabet[rand(0, alphabet.length - 1)] + s.slice(i + 1);
    case 'insert':
      return s.slice(0, i) + alphabet[rand(0, alphabet.length - 1)] + s.slice(i);
  }
};

// 🔹 основна функція — генерація відповіді бота
export function generateBotAnswer(params: {
  mode: 'mcq' | 'typein';
  correctText: string;
  choices?: string[];
  timerMs?: number;
}) {
  const { mode, correctText, choices = [], timerMs = 8000 } = params;

  // шанс відповісти правильно — залежно від режиму
  const correctProb = mode === 'mcq' ? 0.65 : 0.55;
  const botIsCorrect = Math.random() < correctProb;
  const botPts = botIsCorrect ? 1 : 0;

  let botText: string;
  if (botIsCorrect) {
    botText = correctText;
  } else {
    botText =
      mode === 'mcq'
        ? pickWrong(choices, correctText) || typo(correctText)
        : typo(correctText);
  }

  const botTimeMs = rand(Math.round(timerMs * 0.25), Math.round(timerMs * 0.9));

  return {
    text: botText,
    isCorrect: botIsCorrect,
    points: botPts,
    timeMs: botTimeMs,
  };
}