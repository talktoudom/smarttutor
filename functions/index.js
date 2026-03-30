const functions = require("firebase-functions");
const axios = require("axios");
const cors = require("cors")({ origin: true });

// Prefer Firebase functions config; fallback to env var
const OPENAI_API_KEY =
  (functions.config().openai && functions.config().openai.key) ||
  process.env.OPENAI_API_KEY;

// Pick a modern model you have access to.
// (If you already know which model works for your org/account, set it here.)
const MODEL = process.env.OPENAI_MODEL || "gpt-4o-mini";

function buildPrompt({ mode, subject, question, context, practiceCount }) {
  switch (mode) {
    case "tutor": {
      const topic = subject || question || context || "General";
      return (
        `You are a helpful, patient tutor for WAEC/NECO level students.\n` +
        `Teach the topic clearly: "${topic}".\n` +
        `Use simple language, step-by-step reasoning, 1 worked example, and a short recap.`
      );
    }

    case "hint": {
      const q = question || context || subject;
      return (
        `Give a subtle hint WITHOUT giving the final answer.\n` +
        `2–4 sentences maximum.\n\n` +
        `Question:\n${q}`
      );
    }

    case "explain": {
      const q = question || context || subject;
      return (
        `Explain the solution clearly and step-by-step.\n` +
        `Mention common mistakes briefly.\n\n` +
        `Question:\n${q}`
      );
    }

    case "practice": {
      const n = Math.max(1, Math.min(15, Number(practiceCount) || 3));
      const topic = subject || question || context || "General practice";
      return (
        `Generate ${n} fresh multiple-choice practice questions for "${topic}" (WAEC/NECO level).\n` +
        `Return ONLY a numbered list of questions with options A–D.\n` +
        `Do NOT include answers or explanations.`
      );
    }

    default: {
      const q = question || subject || context || "Help the student.";
      return (
        `You are SmartTutor AI for WAEC/NECO students.\n` +
        `Answer helpfully and clearly.\n\n` +
        `User:\n${q}`
      );
    }
  }
}

// Extract combined output text from Responses API format
function extractOutputText(respData) {
  // Responses API returns an "output" array with messages containing "content" items,
  // including items with type: "output_text". :contentReference[oaicite:1]{index=1}
  const out = respData && Array.isArray(respData.output) ? respData.output : [];
  let text = "";
  for (const item of out) {
    if (!item || !Array.isArray(item.content)) continue;
    for (const c of item.content) {
      if (c && c.type === "output_text" && typeof c.text === "string") {
        text += c.text;
      }
    }
  }
  return text.trim() || "…";
}

exports.smartTutor = functions
  .region("us-central1")
  .https.onRequest((req, res) => {
    cors(req, res, async () => {
      try {
        // CORS preflight
        if (req.method === "OPTIONS") {
          res.set("Access-Control-Allow-Origin", "*");
          res.set("Access-Control-Allow-Methods", "POST, OPTIONS");
          res.set("Access-Control-Allow-Headers", "Content-Type, Authorization");
          return res.status(204).send("");
        }

        if (req.method !== "POST") {
          return res.status(405).json({ error: "Method not allowed" });
        }

        if (!OPENAI_API_KEY) {
          return res.status(500).json({ error: "Missing OpenAI API key" });
        }

        const body = req.body || {};
        const mode = String(body.mode || "tutor");
        const subject = String(body.subject || "");
        const question = String(body.question || "");
        const context = String(body.context || "");
        const practiceCount = body.practiceCount;

        const prompt = buildPrompt({ mode, subject, question, context, practiceCount });

        console.log(
          JSON.stringify(
            {
              tag: "smartTutor:request",
              mode,
              model: MODEL,
              subjectPreview: subject.slice(0, 80),
              questionPreview: question.slice(0, 80),
              contextPreview: context.slice(0, 120),
              promptPreview: prompt.slice(0, 160),
            },
            null,
            2
          )
        );

        // ✅ Responses API (recommended newer flow) :contentReference[oaicite:2]{index=2}
        const response = await axios.post(
          "https://api.openai.com/v1/responses",
          {
            model: MODEL,
            input: [
              {
                role: "system",
                content: [{ type: "input_text", text: "You are SmartTutor AI." }],
              },
              {
                role: "user",
                content: [{ type: "input_text", text: prompt }],
              },
            ],
            // Optional knobs
            max_output_tokens: 700,
          },
          {
            headers: {
              Authorization: `Bearer ${OPENAI_API_KEY}`,
              "Content-Type": "application/json",
            },
            timeout: 30000,
          }
        );

        const reply = extractOutputText(response.data);

        res.set("Access-Control-Allow-Origin", "*");
        return res.status(200).json({ reply });
      } catch (error) {
        console.error("smartTutor error:", error?.response?.data || error.message);
        res.set("Access-Control-Allow-Origin", "*");
        return res.status(500).json({ error: "AI tutor failed to respond" });
      }
    });
  });
