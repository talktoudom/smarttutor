// scripts/generate-subjects.cjs
const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");

const DATA_DIR = path.resolve(process.argv.includes("--data") ? process.argv[process.argv.indexOf("--data")+1] : "public/data");
const OUT_FILE = path.resolve(process.argv.includes("--out") ? process.argv[process.argv.indexOf("--out")+1] : path.join(DATA_DIR, "subjects.json"));

const color = {
  g: (s) => `\x1b[32m${s}\x1b[0m`,
  y: (s) => `\x1b[33m${s}\x1b[0m`,
  r: (s) => `\x1b[31m${s}\x1b[0m`,
  c: (s) => `\x1b[36m${s}\x1b[0m`,
};

function slugToTitle(slug) {
  return slug
    .replace(/[_\-]+/g, " ")
    .replace(/\b\w/g, (m) => m.toUpperCase())
    .replace(/\s+/g, " ")
    .trim();
}

console.log(color.c(`Scanning ${DATA_DIR} ...`));
if (!fs.existsSync(DATA_DIR)) {
  console.error(color.r(`Data directory not found: ${DATA_DIR}`));
  process.exit(1);
}

const files = fs.readdirSync(DATA_DIR).filter(f => f.toLowerCase().endsWith(".json") && f.toLowerCase() !== "subjects.json" && f.toLowerCase() !== "manifest.json");

const perYearRe = /^(.*?)\W*waec\W*(\d{4})\.json$/i; // captures subject slug & year
const rangeRe = /^(.*?)\W*waec\W*(\d{4})\W*[-–]\W*(\d{4})\.json$/i; // captures subject + start-end
const entries = [];

// First: add explicit per-year files
for (const fn of files) {
  // prefer per-year and range matches
  const r1 = fn.match(perYearRe);
  const rRange = fn.match(rangeRe);
  if (rRange) {
    // a merged range file exists (e.g. Biology-waec-2015-2024.json)
    const subjSlug = rRange[1] || fn.replace(/\.json$/i, "");
    const start = rRange[2];
    const end = rRange[3];
    const label = `${slugToTitle(subjSlug)} WAEC ${start}–${end}`;
    entries.push({ label, file: fn });
    continue;
  }
  if (r1) {
    const subjSlug = r1[1];
    const year = r1[2];
    const label = `${slugToTitle(subjSlug)} WAEC ${year}`;
    entries.push({ label, file: fn });
    continue;
  }

  // fallback: include any json file in data folder as a label from filename
  const base = fn.replace(/\.json$/i, "");
  entries.push({ label: slugToTitle(base), file: fn });
}

// Sort: subject name then year (attempt numeric sort on trailing year)
entries.sort((a, b) => {
  // pull subject name and year from labels like "Biology WAEC 2019" or "Physics WAEC 2015–2024"
  const labelToKey = (lbl) => {
    const m = lbl.match(/^(.*?)(?:\s+WAEC\s+)?(\d{4})(?:[–-](\d{4}))?$/i);
    if (m) {
      const subj = m[1].toLowerCase();
      const y = parseInt(m[2], 10) || 0;
      return `${subj}::${String(y).padStart(4,"0")}`;
    }
    return lbl.toLowerCase();
  };
  return labelToKey(a.label).localeCompare(labelToKey(b.label), undefined, { numeric: true });
});

// write (backup existing)
try {
  if (fs.existsSync(OUT_FILE)) fs.copyFileSync(OUT_FILE, `${OUT_FILE}.bak-${Date.now()}`);
  fs.writeFileSync(OUT_FILE, JSON.stringify(entries, null, 2), "utf8");
  console.log(color.g(`✅ Wrote ${OUT_FILE} (${entries.length} entries)`));
} catch (err) {
  console.error(color.r("Failed to write subjects.json:"), err.message);
  process.exit(2);
}

// Play Windows sound (optional)
try {
  if (process.platform === "win32") {
    execSync(`powershell -c (New-Object Media.SoundPlayer 'C:\\Windows\\Media\\tada.wav').PlaySync()`);
  }
} catch (e) { /* ignore */ }

console.log(color.c("Done."));
