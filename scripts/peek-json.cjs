// scripts/peek-json.cjs
const fs = require("fs");

const file = process.argv[2];
if (!file || !fs.existsSync(file)) {
  console.error("Usage: node scripts\\peek-json.cjs <path-to-json>");
  process.exit(1);
}

const data = JSON.parse(fs.readFileSync(file, "utf8"));
console.log("Count:", Array.isArray(data) ? data.length : 0);
console.log("First 3:");
console.log(JSON.stringify(data.slice(0, 3), null, 2));
