// src/pages/AiTutor.jsx
import React, { useEffect, useMemo, useRef, useState } from "react";
import axios from "axios";
import { MathJax } from "better-react-mathjax";
import { auth } from "../firebase"; // ✅ uses your existing Firebase auth

// Prefer env; fallback to your default Cloud Functions URL
const FUNCTION_URL =
  import.meta.env.VITE_TUTOR_ENDPOINT ||
  "https://us-central1-smarttutor-9ec31.cloudfunctions.net/smartTutor";

const MODES = [
  { key: "tutor", label: "Tutor" },
  { key: "hint", label: "Hint" },
  { key: "explain", label: "Explain" },
  { key: "practice", label: "Practice" },
];

// ---------------------------
// ✅ MathML-safe rendering helpers
// ---------------------------
function escapeHtml(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

/**
 * Convert a string that may contain MathML (<math>...</math>)
 * into SAFE HTML where:
 * - normal text is escaped
 * - MathML blocks are re-inserted unescaped
 */
function toSafeHtmlPreserveMathML(input) {
  if (input == null) return "";

  let s = String(input);

  // Fix a common scrape artifact: </math>=1, when MathML already contains "=1"
  s = s.replace(/<\/math>\s*=\s*1\s*,/gi, "</math>,");
  s = s.replace(/<\/math>\s*=\s*1\s*=\s*1/gi, "</math>=1");

  const mathBlocks = [];
  s = s.replace(/<math[\s\S]*?<\/math>/gi, (m) => {
    const idx = mathBlocks.length;
    mathBlocks.push(m);
    return `@@MATH_BLOCK_${idx}@@`;
  });

  let escaped = escapeHtml(s);

  escaped = escaped.replace(/@@MATH_BLOCK_(\d+)@@/g, (_, n) => {
    const i = Number(n);
    return mathBlocks[i] || "";
  });

  return escaped;
}

function SmartBubbleContent({ content }) {
  const html = useMemo(() => toSafeHtmlPreserveMathML(content), [content]);
  return <span dangerouslySetInnerHTML={{ __html: html }} />;
}

export default function AiTutor() {
  const [messages, setMessages] = useState([
    {
      role: "assistant",
      content:
        "Hi! I’m your SmartTutor AI assistant. Pick a mode (Tutor / Hint / Explain / Practice), then ask away!",
    },
  ]);
  const [input, setInput] = useState("");
  const [subject, setSubject] = useState("");
  const [mode, setMode] = useState("tutor");
  const [loading, setLoading] = useState(false);

  // Optional: practice count hint for the prompt (the function treats it as context)
  const [practiceCount, setPracticeCount] = useState(3);

  const scrollRef = useRef(null);

  useEffect(() => {
    // autoscroll to bottom on new messages
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, loading]);

  const send = async () => {
    const trimmed = input.trim();
    if (!trimmed) return;

    // Validate based on mode
    if ((mode === "hint" || mode === "explain") && !trimmed) {
      alert("Enter the question you want a hint/explanation for.");
      return;
    }
    if (mode === "tutor" && !subject.trim() && !trimmed) {
      alert("Add a subject/topic or type your question for the tutor.");
      return;
    }
    if (mode === "practice" && !subject.trim()) {
      alert("Enter a topic/subject to generate practice questions.");
      return;
    }

    // Build context from last few turns (simple)
    const recent = messages
      .slice(-6)
      .map((m) => `${m.role}: ${m.content}`)
      .join("\n");

    // Prepare payload for the function
    const payload = {
      mode,
      subject: subject.trim() || undefined,
      question: mode === "hint" || mode === "explain" ? trimmed : undefined,
      context:
        mode === "practice"
          ? `User would like about ${practiceCount} questions.\nRecent:\n${recent}`
          : recent,
    };

    // Show user's turn in the chat
    const userTurn = mode === "tutor" ? (subject ? `Topic: ${subject}\n` : "") + trimmed : trimmed;

    setMessages((prev) => [...prev, { role: "user", content: userTurn }]);
    setInput("");
    setLoading(true);

    try {
      // ✅ Optional: attach Firebase ID token if logged in
      let token = null;
      try {
        token = await auth.currentUser?.getIdToken?.();
      } catch {}

      const res = await axios.post(FUNCTION_URL, payload, {
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      });

      const reply = (res.data && res.data.reply) || "…";
      setMessages((prev) => [...prev, { role: "assistant", content: reply }]);
    } catch (err) {
      console.error(err);

      // Helpful error message if your function returns a reason
      const serverMsg =
        err?.response?.data?.error ||
        err?.response?.data?.message ||
        err?.response?.data?.reason ||
        null;

      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: serverMsg
            ? `❌ ${serverMsg}`
            : "❌ I couldn’t reach the tutor service. Please check your connection and try again.",
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleKey = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      send();
    }
  };

  return (
    <div className="flex flex-col h-full">
      {/* Header with AI image */}
      <div className="flex items-center gap-3 mb-4">
        <img
          src="/ai-bot.png"
          alt="SmartTutor AI"
          className="w-12 h-12 rounded-lg border"
          onError={(e) => {
            // graceful fallback if the image is missing
            e.currentTarget.style.display = "none";
          }}
        />
        <div>
          <h2 className="text-2xl font-bold">🤖 AI Tutor</h2>
          <p className="text-sm text-gray-600 dark:text-gray-300">
            Ask questions, get hints, explanations, or generate practice.
          </p>
        </div>
      </div>

      {/* Mode + Subject row */}
      <div className="flex flex-wrap items-center gap-2 mb-3">
        <div className="flex gap-1 bg-gray-100 dark:bg-gray-800 p-1 rounded">
          {MODES.map((m) => (
            <button
              key={m.key}
              onClick={() => setMode(m.key)}
              className={`px-3 py-1 rounded text-sm ${
                mode === m.key ? "bg-blue-600 text-white" : "hover:bg-gray-200 dark:hover:bg-gray-700"
              }`}
              title={m.label}
            >
              {m.label}
            </button>
          ))}
        </div>

        {/* Subject / Topic */}
        <input
          className="flex-1 min-w-[220px] border rounded px-3 py-2 dark:bg-gray-700"
          placeholder="Subject or topic (e.g., Quadratic Equations, Photosynthesis)"
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
        />

        {/* Practice count (visible only in practice mode) */}
        {mode === "practice" && (
          <input
            type="number"
            min={1}
            max={15}
            className="w-28 border rounded px-3 py-2 dark:bg-gray-700"
            value={practiceCount}
            onChange={(e) => setPracticeCount(Number(e.target.value || 3))}
            title="How many practice questions should I generate?"
          />
        )}
      </div>

      {/* Chat area */}
      <div
        ref={scrollRef}
        className="flex-1 border rounded p-4 overflow-y-auto bg-gray-50 dark:bg-gray-800 mb-3"
      >
        {messages.map((msg, i) => {
          const mine = msg.role === "user";
          return (
            <div key={i} className={`mb-3 flex ${mine ? "justify-end" : "justify-start"}`}>
              {/* ✅ Wrap each bubble in MathJax so MathML typesets */}
              <MathJax dynamic>
                <div
                  className={`max-w-[80%] whitespace-pre-wrap px-3 py-2 rounded-lg ${
                    mine
                      ? "bg-blue-600 text-white"
                      : "bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100 border dark:border-gray-700"
                  }`}
                >
                  <SmartBubbleContent content={msg.content} />
                </div>
              </MathJax>
            </div>
          );
        })}
        {loading && <p className="text-gray-500">Thinking…</p>}
      </div>

      {/* Input */}
      <div className="flex gap-2">
        <textarea
          className="flex-1 border rounded px-3 py-2 dark:bg-gray-700"
          rows={2}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKey}
          placeholder={
            mode === "tutor"
              ? "Ask about your topic or paste a problem…"
              : mode === "hint"
              ? "Paste the question — I’ll give a hint…"
              : mode === "explain"
              ? "Paste the question — I’ll explain the answer…"
              : "Describe the topic; I’ll generate practice questions…"
          }
        />
        <button
          onClick={send}
          className="px-4 py-2 rounded bg-blue-600 text-white hover:bg-blue-700"
          disabled={loading}
        >
          Send
        </button>
      </div>

      {/* Small tips */}
      <div className="mt-2 text-xs text-gray-500">
        Tip: Switch to <b>Hint</b> to get nudges without the full solution; use <b>Practice</b> to get
        fresh questions to try.
      </div>
    </div>
  );
}
