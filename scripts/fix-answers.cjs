// run with: node scripts/fix-answers.cjs
const fs = require('fs');
const path = require('path');

const DATA_DIR = path.resolve(process.cwd(), 'public', 'data');
if (!fs.existsSync(DATA_DIR)) {
  console.error('No data folder found at', DATA_DIR);
  process.exit(1);
}

const files = fs.readdirSync(DATA_DIR).filter(f => /^Chemistry.*\.json$/i.test(f));
if (!files.length) {
  console.log('No Chemistry JSON files found in', DATA_DIR);
  process.exit(0);
}

const timestamp = new Date().toISOString().replace(/[:.]/g, '-');

const extractLetter = (q) => {
  if (!q) return null;
  if (typeof q.answerIndex === 'number') {
    const v = ['A','B','C','D'][q.answerIndex];
    if (v) return v;
  }
  const candidates = [
    q.answer,
    q.answerLetter,
    q.answerText,
    q.correct,
    q.correctAnswer,
    q.solution,
    q.solutionText,
    q.explanation,
    q.question || ''
  ];
  const scan = (s) => {
    if (!s) return null;
    // common forms: "Correct Answer: A", "Correct Answer: Option B", "Answer: B", "Correct Answer A"
    const m = s.toString().match(/Correct\s*Answer[:\s]*\s*(?:Option\s*)?([ABCD])\b/i) ||
              s.toString().match(/\b(?:Answer|Ans|Correct)[:\s]*\s*(?:Option\s*)?([ABCD])\b/i) ||
              s.toString().match(/\b([ABCD])\b(?!\w)/i);
    return m ? m[1].toUpperCase() : null;
  };
  for (const s of candidates) {
    const r = scan(s);
    if (r) return r;
  }
  return null;
};

for (const file of files) {
  try {
    const full = path.join(DATA_DIR, file);
    const raw = fs.readFileSync(full, 'utf8');
    const data = JSON.parse(raw);
    const arr = Array.isArray(data) ? data : (data.questions || []);
    if (!Array.isArray(arr)) {
      console.warn(file, 'does not contain an array of questions (skipping)');
      continue;
    }

    const backupFile = path.join(DATA_DIR, `${file}.backup-${timestamp}.json`);
    fs.copyFileSync(full, backupFile);

    let fixed = 0, existed = 0, total = arr.length;
    arr.forEach((q, i) => {
      if (!q) return;
      if (q.answer || q.answerLetter || typeof q.answerIndex === 'number') {
        existed++;
        return;
      }
      const letter = extractLetter(q);
      if (letter && /[ABCD]/.test(letter)) {
        // prefer answerLetter then answer
        q.answer = letter;
        fixed++;
      }
    });

    // write back (if top-level was object with questions, preserve that shape)
    const out = Array.isArray(data) ? arr : { ...data, questions: arr };
    fs.writeFileSync(full, JSON.stringify(out, null, 2), 'utf8');
    console.log(`${file}: total=${total} existed=${existed} fixed=${fixed} (backup: ${path.basename(backupFile)})`);
  } catch (err) {
    console.error('Failed:', file, err);
  }
}
console.log('Done. If you want other subjects, change the filename filter in the script.');
