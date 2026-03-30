// scripts/scrape-myschool.js — v5 (ESM, hardened, clicks "View/Show Answer")
// Usage: node scripts/scrape-myschool.js physics waec 2016

import puppeteer from "puppeteer";
import fs from "node:fs/promises";

const args = process.argv.slice(2);
if (args.length < 3) {
  console.error("Usage: node scripts/scrape-myschool.js <subject> <exam_type> <year>");
  process.exit(1);
}

const SUBJECT = (args[0] || "").toLowerCase();
const EXAM_TYPE = (args[1] || "").toLowerCase();
const EXAM_YEAR = Number(args[2] || "2016");

const LIST_URL = (p = 1) =>
  `https://myschool.ng/classroom/${SUBJECT}?exam_type=${EXAM_TYPE}&exam_year=${EXAM_YEAR}&type=obj&page=${p}`;

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/127.0.0.0 Safari/537.36";

const LETTERS = ["A", "B", "C", "D"];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const outFile = `myschool-${SUBJECT}-${EXAM_TYPE}-${EXAM_YEAR}.json`;

console.log("SCRAPER v5 ▶️ ", { SUBJECT, EXAM_TYPE, EXAM_YEAR });

const browser = await puppeteer.launch({ headless: true });
const page = await browser.newPage();
await page.setUserAgent(UA);
await page.setViewport({ width: 1280, height: 900 });

const collected = [];
let pageNum = 1;

while (true) {
  const url = LIST_URL(pageNum);
  console.log(`🧭 List page: ${url}`);

  try {
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 60000 });
  } catch (e) {
    console.error("❌ list goto failed:", e.message);
    break;
  }

  // Collect question detail links by regex (class names on site can vary)
  const links = await page.$$eval("a", (as) =>
    Array.from(
      new Set(
        as
          .map((a) => a.href)
          .filter((h) => /\/classroom\/[a-z-]+\/\d+/.test(h))
      )
    )
  );

  if (!links.length) {
    console.log("⚠️  No detail links found here. Stopping.");
    break;
  }

  console.log(`🔗 Found ${links.length} detail links on page ${pageNum}.`);

  for (const href of links) {
    const p = await browser.newPage();
    await p.setUserAgent(UA);
    await p.setViewport({ width: 1200, height: 900 });

    try {
      console.log(`  ➜ Visiting ${href}`);
      await p.goto(href, { waitUntil: "domcontentloaded", timeout: 60000 });

      // Try to reveal the answer if it's hidden behind a "View/Show Answer" button
      const clicked = await p.evaluate(() => {
        const btn = Array.from(document.querySelectorAll("a,button"))
          .find((el) => /view answer|show answer|see answer/i.test(el.innerText || ""));
        if (btn) {
          btn.click();
          return true;
        }
        return false;
      });
      if (clicked) await p.waitForTimeout(700);

      // Wait until "Correct Answer: Option X" text appears anywhere
      await p.waitForFunction(
        () => /Correct Answer:\s*Option\s*[A-D]/i.test(document.body.innerText || ""),
        { timeout: 15000 }
      );

      // Extract strictly from the container that holds the answer (avoid header/footer)
      const item = await p.evaluate((LETTERS) => {
        const getText = (el) => (el ? (el.textContent || "").trim() : "");
        const all = Array.from(document.querySelectorAll("*"));

        // Find the node containing "Correct Answer: Option X"
        const ansNode = all.find((el) =>
          /Correct Answer:\s*Option\s*[A-D]/i.test(getText(el))
        );
        if (!ansNode) return null;

        // Scope to nearest meaningful container
        const container =
          ansNode.closest("article, .post, .content, .question, .entry, main, .container, .main") ||
          ansNode.parentElement ||
          document.body;

        // QUESTION: prefer a heading inside the same container
        let question =
          getText(container.querySelector(".question-title")) ||
          getText(container.querySelector("h1, h2, h3, h4"));
        if (!question) {
          // Fallback: find the first non-empty paragraph before options
          const p = Array.from(container.querySelectorAll("p")).find((x) => getText(x).length > 10);
          if (p) question = getText(p);
        }

        // OPTIONS: first four <li> in the container (normalize "A. .." / "A) ..")
        const options = {};
        for (const li of Array.from(container.querySelectorAll("li"))) {
          let t = getText(li);
          if (!t) continue;
          t = t.replace(/^\s*([ABCD])\s*[\.\)]\s*/i, "$1|").trim();
          const m = t.match(/^([ABCD])\|(.+)/i);
          if (m) {
            const L = m[1].toUpperCase();
            if (!options[L]) options[L] = m[2].trim();
          } else {
            const next = LETTERS[Object.keys(options).length];
            if (next) options[next] = t;
          }
          if (Object.keys(options).length >= 4) break;
        }

        // ANSWER: extract the letter from the same node
        const mAns = (getText(ansNode).match(/Option\s*([A-D])/i) || [])[1];
        const answer = mAns ? mAns.toUpperCase() : null;

        // EXPLANATION: look for an "Explanation" heading or a paragraph after answer node
        let explanation = "";
        const explHdr = Array.from(container.querySelectorAll("*")).find((el) =>
          /^Explanation$/i.test(getText(el))
        );
        if (explHdr && explHdr.nextElementSibling) {
          explanation = getText(explHdr.nextElementSibling);
        } else if (ansNode.nextElementSibling) {
          explanation = getText(ansNode.nextElementSibling);
        }

        return { question, options, answer, explanation, url: location.href };
      }, LETTERS);

      // Validate strictly (avoid menu/header)
      const isGood =
        item &&
        typeof item === "object" &&
        item.question &&
        LETTERS.every((L) => item.options && typeof item.options[L] === "string" && item.options[L].trim()) &&
        item.answer &&
        LETTERS.includes(item.answer);

      if (isGood) {
        collected.push({
          subject: SUBJECT,
          examType: EXAM_TYPE,
          examYear: EXAM_YEAR,
          question: item.question,
          options: item.options,
          answer: item.answer,
          explanation: item.explanation || "",
          sourceUrl: item.url,
        });
        console.log(`     ✅ captured (${collected.length})`);
      } else {
        console.log("     ⚠️  skipped: incomplete parse");
      }

      await sleep(200 + Math.random() * 300);
    } catch (e) {
      console.warn(`  ⚠️  detail failed: ${e.message}`);
    } finally {
      await p.close();
    }
  }

  pageNum += 1;
  await sleep(600 + Math.random() * 400);
}

// Save results
await fs.writeFile(outFile, JSON.stringify(collected, null, 2), "utf8");
await browser.close();
console.log(`✅ Saved ${collected.length} items to ${outFile}`);

