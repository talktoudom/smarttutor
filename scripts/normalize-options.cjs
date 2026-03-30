// scripts/normalize-options.cjs
// Run with: node scripts/normalize-options.cjs
const fs = require("fs");
const path = require("path");

const DATA_DIR = path.resolve(__dirname, "../public/data");
const PATTERN = /^Chemistry[-_].*\.json$/i; // adjust if you want other subjects

const LETTERS = ["A", "B", "C", "D"];

function tryExtractText(v) {
  if (v == null) return "";
  if (typeof v === "string") return v.trim();
  if (typeof v === "number" || typeof v === "boolean") return String(v);
  // v is object -> try common text-like keys
  for (const k of ["text", "label", "value", "html", "content", "option", "optionText"]) {
    if (typeof v[k] === "string" && v[k].trim()) return v[k].trim();
  }
  // if there's a nested object with 'text' etc
  for (const k of Object.keys(v)) {
    const val = v[k];
    if (typeof val === "string" && val.trim()) return val.trim();
  }
  // fallback to JSON string (short)
  try {
    const s = JSON.stringify(v);
    return s.length > 200 ? s.slice(0, 200) + "…" : s;
  } catch {
    return "";
  }
}

function normalizeAnswer(q) {
  // prefer numeric index -> letter
  if (typeof q.answerIndex === "number" && Number.isFinite(q.answerIndex)) {
    const idx = q.answerIndex;
    if (idx >= 0 && idx < LETTERS.length) return LETTERS[idx];
  }
  // string forms
  const raw = (q.answerLetter || q.answer || q.correct || q.ans || "").toString().trim();
  if (!raw) return undefined;
  // common patterns: "Option B", "option b", "B", "b", "2" (1-based index)
  const mLetter = raw.toUpperCase().match(/[ABCD]/);
  if (mLetter) return mLetter[0];
  const mNum = raw.match(/(\d+)/);
  if (mNum) {
    const n = parseInt(mNum[1], 10);
    // often 1..4 -> map to A..D
    if (n >= 1 && n <= 4) return LETTERS[n - 1];
  }
  return undefined;
}

function processQuestions(arr) {
  return arr.map((q, i) => {
    const out = { ...q };
    // normalize number
    out.number = out.number ?? i + 1;

    // 1) HTML schema present? keep as-is (optionsHtml)
    if (Array.isArray(out.optionsHtml) && out.optionsHtml.length >= 4) {
      // ensure first 4 are strings
      out.optionsHtml = out.optionsHtml.slice(0, 4).map((o) => (typeof o === "string" ? o : tryExtractText(o)));
    } else {
      // Plain options schema: convert options object -> {A: "x", B: "..." }
      const opts = out.options || out.choice || out.choices || {};
      // If opts is array, try convert to A..D
      if (Array.isArray(opts)) {
        const obj = {};
        for (let j = 0; j < 4; j++) {
          obj[LETTERS[j]] = tryExtractText(opts[j] ?? "");
        }
        out.options = obj;
      } else if (opts && typeof opts === "object") {
        // The file has options as object; their values may be objects
        const obj = {};
        // try keys A,B,C,D first; otherwise use object's first 4 keys
        const keys = LETTERS.every((L) => Object.prototype.hasOwnProperty.call(opts, L))
          ? LETTERS
          : Object.keys(opts).slice(0, 4);
        for (let j = 0; j < keys.length; j++) {
          const key = keys[j];
          const rawVal = opts[key];
          obj[LETTERS[j]] = tryExtractText(rawVal);
        }
        // ensure all A..D exist
        for (let k = 0; k < 4; k++) {
          out.options = out.options || {};
          out.options[LETTERS[k]] = obj[LETTERS[k]] ?? out.options[LETTERS[k]] ?? "";
        }
      } else {
        // no options object present - leave as-is. We'll try to generate empty strings
        out.options = out.options || { A: "", B: "", C: "", D: "" };
      }
    }

    // Normalize answer
    const norm = normalizeAnswer(out);
    if (norm) {
      out.answerLetter = norm;
      // remove ambiguous fields
      delete out.answerIndex;
      delete out.answer;
      delete out.correct;
      delete out.ans;
    } else {
      // leave as-is (we'll let QuizPage's soft fallback deal with it), but ensure answerLetter missing
      delete out.answerIndex;
    }

    return out;
  });
}

function readJsonFile(filePath) {
  const raw = fs.readFileSync(filePath, "utf8");
  try {
    return JSON.parse(raw);
  } catch (err) {
    console.error("Failed to parse JSON:", filePath, err.message);
    return null;
  }
}

function writeBackupAndSave(filePath, data) {
  const dir = path.dirname(filePath);
  const base = path.basename(filePath);
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const bak = path.join(dir, base + `.backup-${stamp}.json`);
  try {
    fs.copyFileSync(filePath, bak);
  } catch (err) {
    // ignore
  }
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2) + "\n", "utf8");
}

const files = fs.readdirSync(DATA_DIR).filter((f) => PATTERN.test(f));
if (!files.length) {
  console.log("No files matched pattern in", DATA_DIR);
  process.exit(0);
}

for (const file of files) {
  const fp = path.join(DATA_DIR, file);
  const json = readJsonFile(fp);
  if (!json) continue;

  let topIsArray = false;
  let questions = [];
  if (Array.isArray(json)) {
    topIsArray = true;
    questions = json;
  } else if (Array.isArray(json.questions)) {
    questions = json.questions;
  } else {
    // no questions found, skip
    console.log(`Skipping ${file}: no questions array found at top-level or json.questions`);
    continue;
  }

  const beforeTotal = questions.length;
  const processed = processQuestions(questions);
  // write back preserving shape
  const out = topIsArray ? processed : { ...json, questions: processed };
  writeBackupAndSave(fp, out);
  console.log(`${file}: normalized ${beforeTotal} questions (backup created)`);
}

console.log("Done.");
