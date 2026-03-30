#!/usr/bin/env node
/**
 * One-time MathML cleanup for SmartTutor datasets.
 *
 * Fixes the pattern:
 *   "... </math>=1, ..."  (duplicate)
 * when the MathML already contains "= 1" inside:
 *   <mo>=</mo><mn>1</mn>
 *
 * - Scans public/data/**/*.json
 * - Skips public/data/subjects.json
 * - Creates .bak backups
 * - Writes prettified JSON
 */

import fs from "node:fs/promises";
import path from "node:path";

const ROOT = process.cwd();
const DATA_DIR = path.join(ROOT, "public", "data");

function isObject(v) {
  return v && typeof v === "object" && !Array.isArray(v);
}

function mathmlContainsEqualsOne(mathmlInner) {
  // fairly strict: must have "=" and a 1 near it
  // common: <mo>=</mo><mn>1</mn>
  // also allow whitespace/newlines
  const s = String(mathmlInner);
  return /<mo>\s*=\s*<\/mo>/i.test(s) && /<mn>\s*1\s*<\/mn>/i.test(s);
}

function cleanupMathmlDupEqualsOne(text) {
  if (text == null) return text;
  if (typeof text !== "string") return text;

  let s = text;

  // Find all MathML blocks, and if they contain "=1" internally,
  // remove an immediate "=1" (with spaces) right after </math>.
  // Also handle the common variant: </math>=1, (comma)
  const mathBlockRe = /(<math\b[^>]*>[\s\S]*?<\/math>)/gi;

  s = s.replace(mathBlockRe, (block) => {
    // We only adjust the *outside* duplicate "=1" later, but we need to mark blocks that contain "=1"
    return block;
  });

  // Now do a pass that looks for "</math>" followed by "=1" when the preceding MathML contains "=1".
  // We do this with a regex that captures the math block + immediate tail.
  const mathPlusTailRe =
    /(<math\b[^>]*>[\s\S]*?<\/math>)(\s*=\s*1\b)(\s*,?)/gi;

  s = s.replace(mathPlusTailRe, (full, mathBlock, tailEq1, after) => {
    // extract inner MathML content
    const inner = mathBlock
      .replace(/^[\s\S]*?<math\b[^>]*>/i, "")
      .replace(/<\/math>[\s\S]*$/i, "");

    if (mathmlContainsEqualsOne(inner)) {
      // drop the outside "=1", keep punctuation/comma if present
      return `${mathBlock}${after || ""}`;
    }
    // otherwise keep as-is
    return full;
  });

  return s;
}

function cleanQuestionObject(q) {
  if (!isObject(q)) return q;

  // clean plain schema fields
  if (typeof q.question === "string") q.question = cleanupMathmlDupEqualsOne(q.question);
  if (typeof q.explanation === "string") q.explanation = cleanupMathmlDupEqualsOne(q.explanation);

  // options object
  if (isObject(q.options)) {
    for (const k of ["A", "B", "C", "D"]) {
      if (typeof q.options[k] === "string") {
        q.options[k] = cleanupMathmlDupEqualsOne(q.options[k]);
      }
    }
  }

  // clean HTML schema too (if you have it)
  if (typeof q.questionHtml === "string") q.questionHtml = cleanupMathmlDupEqualsOne(q.questionHtml);
  if (Array.isArray(q.optionsHtml)) {
    q.optionsHtml = q.optionsHtml.map((x) =>
      typeof x === "string" ? cleanupMathmlDupEqualsOne(x) : x
    );
  }
  if (typeof q.solutionHtml === "string") q.solutionHtml = cleanupMathmlDupEqualsOne(q.solutionHtml);

  return q;
}

async function walk(dir) {
  const out = [];
  const entries = await fs.readdir(dir, { withFileTypes: true });
  for (const e of entries) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) {
      out.push(...(await walk(p)));
    } else {
      out.push(p);
    }
  }
  return out;
}

async function main() {
  console.log("Scanning:", DATA_DIR);

  const files = (await walk(DATA_DIR))
    .filter((f) => f.toLowerCase().endsWith(".json"))
    .filter((f) => path.basename(f).toLowerCase() !== "subjects.json")
    .filter((f) => !f.toLowerCase().endsWith(".bak"));

  console.log(`Found ${files.length} JSON file(s).`);

  let changedCount = 0;

  for (const file of files) {
    let raw;
    try {
      raw = await fs.readFile(file, "utf8");
    } catch (e) {
      console.warn("Skip unreadable:", file);
      continue;
    }

    let data;
    try {
      data = JSON.parse(raw);
    } catch (e) {
      console.warn("Skip invalid JSON:", file);
      continue;
    }

    const before = JSON.stringify(data);

    // Support both:
    // 1) top-level array
    // 2) { questions: [...] }
    let arr = [];
    if (Array.isArray(data)) arr = data;
    else if (isObject(data) && Array.isArray(data.questions)) arr = data.questions;
    else {
      // unknown shape, skip
      continue;
    }

    const cleaned = arr.map((q) => cleanQuestionObject(q));

    // write back same top-level shape you currently have:
    // If you want universal schema (top-level array), always output array:
    const output = cleaned;

    const after = JSON.stringify(output);

    if (before !== after) {
      const bak = `${file}.bak`;
      // create backup (only once)
      try {
        await fs.access(bak);
      } catch {
        await fs.writeFile(bak, raw, "utf8");
      }

      await fs.writeFile(file, JSON.stringify(output, null, 2) + "\n", "utf8");
      changedCount++;
      console.log("✔ cleaned:", path.relative(ROOT, file));
    }
  }

  console.log(`Done. Updated ${changedCount} file(s). Backups are *.json.bak`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
