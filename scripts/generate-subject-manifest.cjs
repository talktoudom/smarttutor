// scripts/generate-subject-manifest.cjs
// Scans public/data/*.json and writes public/data/manifest.json
const fs = require("fs");
const path = require("path");

const dataDir = path.join(process.cwd(), "public", "data");
const outFile = path.join(dataDir, "manifest.json");

if (!fs.existsSync(dataDir)) {
  console.error("❌ public/data directory not found:", dataDir);
  process.exit(1);
}

const files = fs
  .readdirSync(dataDir)
  .filter((f) => f.toLowerCase().endsWith(".json") && f.toLowerCase() !== "manifest.json");

// Write a plain array of filenames so the frontend stays simple
fs.writeFileSync(outFile, JSON.stringify(files, null, 2), "utf8");
console.log(`✅ Wrote ${files.length} entries to ${outFile}`);
