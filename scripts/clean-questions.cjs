// scripts/clean-questions.cjs
// Usage: node scripts\clean-questions.cjs public\data\Physics-waec-2016.json
const fs = require("fs");

const infile = process.argv[2];
if (!infile || !fs.existsSync(infile)) {
  console.error("Usage: node scripts\\clean-questions.cjs <file.json>");
  process.exit(1);
}

const BAD_SNIPPETS = [
  "Welcome to Myschool",
  "Username",
  "Sign in",
  "Latest News",
  "JAMB News",
  "Post-UTME News",
  "Admission News",
  "Buy Now",
  "Enter Store",
  "Whatsapp Groups",
  "Project & Research Materials",
];

const looksLikeNav = (s = "") => BAD_SNIPPETS.some(k => s.includes(k));

const isValidItem = (it) => {
  if (!it || typeof it !== "object") return false;
  if (!it.question || it.question.length < 8) return false;
  if (looksLikeNav(it.question)) return false;
  const opts = it.options || {};
  const letters = ["A","B","C","D"];
  if (!letters.every(L => typeof opts[L] === "string" && opts[L].trim())) return false;
  if (!it.answer || !letters.includes(it.answer)) return false;
  // reject if any option looks like nav/footer text
  if (letters.some(L => looksLikeNav(opts[L]))) return false;
  return true;
};

const raw = JSON.parse(fs.readFileSync(infile, "utf8"));
const arr = Array.isArray(raw) ? raw : [];
const cleaned = arr.filter(isValidItem);

// Optional: renumber in order
let n = 1;
const renumbered = cleaned.map(it => ({ ...it, number: n++ }));

const backup = infile.replace(/\.json$/i, `.backup-${Date.now()}.json`);
fs.copyFileSync(infile, backup);
fs.writeFileSync(infile, JSON.stringify(renumbered, null, 2), "utf8");

console.log(`✅ Cleaned: kept ${renumbered.length} of ${arr.length} items`);
console.log(`🗂️  Backup saved as: ${backup}`);
