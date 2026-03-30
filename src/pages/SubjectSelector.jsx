// src/pages/SubjectSelector.jsx
import React, { useEffect, useMemo, useState } from "react";
import { readPartnerCookie } from "../lib/partnerRef";

// lightweight HEAD check used to mark a file as available
async function checkFileExists(path) {
  try {
    const res = await fetch(path, { method: "HEAD", cache: "no-store" });
    return res.ok;
  } catch {
    return false;
  }
}

// Small subject -> icon map
const SUBJECT_ICONS = {
  physics: "🔭",
  chemistry: "⚗️",
  biology: "🧬",
  mathematics: "➗",
  math: "➗",
  english: "📘",
  literature: "📚",
  economics: "💹",
  commerce: "💼",
  accounting: "🧮",
  geography: "🗺️",
  "agricultural science": "🌾",
  agriculture: "🌾",
  government: "🏛️",
  default: "📚",
};

function getIconForSubject(subject) {
  if (!subject) return SUBJECT_ICONS.default;
  const key = subject.toLowerCase();
  if (SUBJECT_ICONS[key]) return SUBJECT_ICONS[key];
  for (const k of Object.keys(SUBJECT_ICONS)) {
    if (k !== "default" && key.includes(k)) return SUBJECT_ICONS[k];
  }
  return SUBJECT_ICONS.default;
}

function formatYear(year) {
  if (!year) return "Unknown year";
  return String(year);
}

function makeLegacySubjectLabel(paper) {
  if (!paper) return "Mathematics";
  const subject = paper.subject || "Mathematics";
  const exam = paper.exam || "WAEC";
  const year = paper.year || "";
  return [subject, exam, year].filter(Boolean).join(" ");
}

export default function SubjectSelector({ setActivePage, setSelectedSubject }) {
  const [papers, setPapers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [partnerCode, setPartnerCode] = useState(null);
  const [expanded, setExpanded] = useState({});
  const [filter, setFilter] = useState("");
  const [selectedExam, setSelectedExam] = useState("WAEC");

  useEffect(() => {
    setPartnerCode(readPartnerCookie());
    let mounted = true;

    (async () => {
      setLoading(true);
      try {
        const res = await fetch("/data/exam-index.json", { cache: "no-store" });
        if (!res.ok) throw new Error("Failed to load exam-index.json");

        const list = await res.json(); // expected [{ exam, subject, year, file }, ...]

        const normalized = (Array.isArray(list) ? list : [])
          .filter((entry) => entry && entry.subject && entry.file)
          .map((entry) => ({
            exam: entry.exam || "WAEC",
            subject: entry.subject,
            year: entry.year,
            file: entry.file,
            available: null,
          }));

        await Promise.all(
          normalized.map(async (item) => {
            const ok = await checkFileExists(`/data/${item.file}`);
            item.available = ok;
          })
        );

        if (!mounted) return;
        setPapers(normalized);
      } catch (err) {
        console.error("Failed to load exam index:", err);
        if (mounted) setPapers([]);
      } finally {
        if (mounted) setLoading(false);
      }
    })();

    return () => {
      mounted = false;
    };
  }, []);

  const exams = useMemo(() => {
    const unique = [...new Set(papers.map((p) => p.exam).filter(Boolean))];
    return unique.sort((a, b) => a.localeCompare(b));
  }, [papers]);

  useEffect(() => {
    if (!exams.length) return;
    if (!exams.includes(selectedExam)) {
      setSelectedExam(exams[0]);
    }
  }, [exams, selectedExam]);

  const filteredPapers = useMemo(() => {
    const q = filter.trim().toLowerCase();

    return papers.filter((p) => {
      if (selectedExam && p.exam !== selectedExam) return false;
      if (!q) return true;

      return (
        String(p.subject || "").toLowerCase().includes(q) ||
        String(p.exam || "").toLowerCase().includes(q) ||
        String(p.year || "").toLowerCase().includes(q) ||
        String(p.file || "").toLowerCase().includes(q)
      );
    });
  }, [papers, filter, selectedExam]);

  const groups = useMemo(() => {
    const map = new Map();

    for (const paper of filteredPapers) {
      const subject = paper.subject;
      if (!map.has(subject)) map.set(subject, []);
      map.get(subject).push(paper);
    }

    return Array.from(map.entries())
      .map(([subject, items]) => ({
        subject,
        icon: getIconForSubject(subject),
        items: items.sort((a, b) => Number(a.year || 0) - Number(b.year || 0)),
      }))
      .sort((a, b) => a.subject.localeCompare(b.subject));
  }, [filteredPapers]);

  const toggleSubject = (subject) => {
    setExpanded((prev) => ({ ...prev, [subject]: !prev[subject] }));
  };

  const handleSelect = (paper) => {
    if (!paper?.file) return;

    const fullPaper = {
      exam: paper.exam || "WAEC",
      subject: paper.subject || "Mathematics",
      year: paper.year || null,
      file: paper.file,
    };

    const legacySubject = makeLegacySubjectLabel(fullPaper);

    // new structured flow
    localStorage.setItem("selectedExamPaper", JSON.stringify(fullPaper));

    // backward compatibility for older parts of the app
    localStorage.setItem("selectedSubject", legacySubject);
    localStorage.setItem("selectedFile", paper.file);

    setSelectedSubject?.(legacySubject);
    setActivePage?.("Quiz");
  };

  if (loading) return <div className="p-6">Loading subjects…</div>;

  return (
    <div className="p-6">
      {partnerCode && (
        <div className="mb-4 p-2 rounded border border-amber-400 bg-amber-50 text-amber-900">
          Partner code active: <b>{partnerCode}</b>
        </div>
      )}

      <div className="flex flex-col gap-3 mb-5 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-2xl font-bold">Select a Subject</h1>
          <p className="text-sm text-gray-600 dark:text-gray-300">
            Choose exam, subject, and year to start a past questions quiz.
          </p>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row">
          <select
            value={selectedExam}
            onChange={(e) => setSelectedExam(e.target.value)}
            className="px-3 py-2 border rounded-lg text-sm"
          >
            {exams.length === 0 ? (
              <option value="WAEC">WAEC</option>
            ) : (
              exams.map((exam) => (
                <option key={exam} value={exam}>
                  {exam}
                </option>
              ))
            )}
          </select>

          <input
            type="search"
            placeholder="Search subjects or year…"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            className="px-3 py-2 border rounded-lg text-sm w-full sm:w-56"
          />
        </div>
      </div>

      <div className="space-y-3">
        {groups.length === 0 && (
          <div className="text-gray-500">
            No subjects match your search.
          </div>
        )}

        {groups.map((g) => {
          const hasAvailable = g.items.some((it) => it.available);

          return (
            <div
              key={g.subject}
              className="p-3 rounded-xl border shadow-sm bg-white dark:bg-gray-800"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => toggleSubject(g.subject)}
                    className="px-2 py-1 rounded-md border"
                    title={expanded[g.subject] ? "Collapse" : "Expand"}
                  >
                    {expanded[g.subject] ? "▾" : "▸"}
                  </button>

                  <div className="text-2xl">{g.icon}</div>

                  <div>
                    <div className="font-semibold">{g.subject}</div>
                    <div className="text-xs text-gray-500">
                      {g.items.length} year{g.items.length > 1 ? "s" : ""} • {selectedExam}
                    </div>
                  </div>
                </div>

                <button
                  onClick={() => {
                    const ready = g.items.find((it) => it.available);
                    if (ready) handleSelect(ready);
                    else toggleSubject(g.subject);
                  }}
                  className={`px-3 py-1 rounded ${
                    hasAvailable
                      ? "bg-blue-500 text-white"
                      : "bg-gray-200 text-gray-700"
                  }`}
                >
                  {hasAvailable ? "Start" : "Coming soon"}
                </button>
              </div>

              {expanded[g.subject] && (
                <div className="mt-3 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                  {g.items.map((it) => {
                    const disabled = !it.file || it.available === false;

                    return (
                      <button
                        key={`${it.exam}-${it.subject}-${it.year}-${it.file}`}
                        onClick={() => handleSelect(it)}
                        disabled={disabled}
                        className={`p-2 rounded-md text-left border transition ${
                          disabled
                            ? "bg-gray-100 text-gray-400 cursor-not-allowed"
                            : "bg-white hover:bg-blue-50"
                        }`}
                        title={
                          disabled
                            ? it.available === false
                              ? "Data file missing"
                              : "No data yet"
                            : `Start ${it.exam} ${it.subject} ${it.year}`
                        }
                      >
                        <div className="flex items-center justify-between">
                          <div className="font-medium">{formatYear(it.year)}</div>
                          <div className="text-xs">
                            {it.available === true && (
                              <span className="text-green-600">Ready</span>
                            )}
                            {it.available === false && (
                              <span className="text-red-500">Missing</span>
                            )}
                            {it.available === null && (
                              <span className="text-gray-500">Checking…</span>
                            )}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}