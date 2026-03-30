// src/pages/AdminDashboard.jsx
import React, { useEffect, useState } from "react";
import * as XLSX from "xlsx";
import { db, storage } from "../firebase.js";
import {
  doc, getDoc, setDoc, serverTimestamp,
} from "firebase/firestore";
import {
  ref as sRef, uploadString, getDownloadURL, deleteObject,
} from "firebase/storage";

// ---- Helpers ------------------------------------------------
function normalizeRow(row, idx, subject) {
  const question = row.question || row.Question || row["Question Text"] || row.Q || "";
  const A = row.A ?? row.a ?? row.OptionA ?? row["Option A"];
  const B = row.B ?? row.b ?? row.OptionB ?? row["Option B"];
  const C = row.C ?? row.c ?? row.OptionC ?? row["Option C"];
  const D = row.D ?? row.d ?? row.OptionD ?? row["Option D"];
  const E = row.E ?? row.e ?? row.OptionE ?? row["Option E"]; // optional
  const answer = (row.answer || row.Answer || row["Correct Answer"] || "").toString().trim().toUpperCase();
  const explanation = row.explanation || row.Explanation || "";
  const topic = row.topic || row.Topic || row.section || row.Section || row.category || row.Category || "";
  const image = row.image || row.Image || "";

  const options = { A, B, C, D, E };
  Object.keys(options).forEach((k) => {
    if (options[k] == null || options[k] === "") delete options[k];
  });

  return {
    id: row.id || `${subject}-${Date.now()}-${idx}`,
    number: row.number || row.No || row["S/N"] || idx + 1,
    question: String(question || "").trim(),
    options,
    answer,
    explanation: String(explanation || ""),
    topic: topic || undefined,
    image: image || undefined,
  };
}

function validateBank(list) {
  const errors = [];
  const cleaned = [];
  list.forEach((q, i) => {
    if (!q.question) errors.push(`Row ${i + 1}: missing question`);
    if (!q.options || Object.keys(q.options).length < 2)
      errors.push(`Row ${i + 1}: need at least two options`);
    if (!q.answer || !q.options[q.answer])
      errors.push(`Row ${i + 1}: answer must be one of ${Object.keys(q.options || {}).join(", ")}`);
    cleaned.push(q);
  });
  return { errors, cleaned };
}

function useIsAdmin() {
  try {
    const raw = localStorage.getItem("smartTutorUser");
    const user = raw ? JSON.parse(raw) : null;
    return user?.role === "admin";
  } catch { return false; }
}

// ---- Component ----------------------------------------------
export default function AdminDashboard() {
  const isAdmin = useIsAdmin();

  const [subject, setSubject] = useState("");
  const [rows, setRows] = useState([]);
  const [preview, setPreview] = useState([]);
  const [partName, setPartName] = useState("");
  const [uploading, setUploading] = useState(false);

  const [parts, setParts] = useState([]);      // [{name, url, path, count, createdAt}]
  const [loadingParts, setLoadingParts] = useState(false);

  // EDIT mode state
  const [editingPart, setEditingPart] = useState(null); // the part meta being edited
  const [editData, setEditData] = useState([]);         // array of questions (editable)
  const [editSaving, setEditSaving] = useState(false);

  if (!isAdmin) {
    return (
      <div className="max-w-md p-6 rounded border dark:border-gray-700 bg-white dark:bg-gray-800">
        <h2 className="text-xl font-bold mb-2">Admin Access Required</h2>
        <p>You’re not signed in as an admin. For local testing, set <code>smartTutorUser.role</code> to <b>"admin"</b>.</p>
      </div>
    );
  }

  // Parse upload
  const handleFile = async (file) => {
    if (!file) return;
    const ext = file.name.split(".").pop().toLowerCase();

    if (ext === "json") {
      const text = await file.text();
      const data = JSON.parse(text);
      const list = Array.isArray(data) ? data : data.questions || [];
      setRows(list);
      return;
    }

    const buf = await file.arrayBuffer();
    const wb = XLSX.read(buf, { type: "array" });
    const ws = wb.Sheets[wb.SheetNames[0]];
    const arr = XLSX.utils.sheet_to_json(ws, { defval: "" });
    setRows(arr);
  };

  // Normalize + validate (upload preview)
  useEffect(() => {
    if (!rows.length || !subject) { setPreview([]); return; }
    const mapped = rows.map((r, i) => normalizeRow(r, i, subject));
    const { errors, cleaned } = validateBank(mapped);
    if (errors.length) console.warn("Validation issues:\n" + errors.slice(0, 10).join("\n"));
    setPreview(cleaned);
  }, [rows, subject]);

  const canImport = Boolean(subject && preview.length && !uploading);

  // Publish to Storage + update Firestore manifest
  const uploadToCloud = async () => {
    if (!canImport) return;
    setUploading(true);
    try {
      const content = JSON.stringify(preview, null, 2);
      const safePart = (partName.trim() || `part-${Date.now()}`).replace(/[^\w.-]/g, "_");
      const fileName = `${safePart}.json`;
      const path = `questions/${subject}/${fileName}`;

      const ref = sRef(storage, path);
      await uploadString(ref, content, "raw");
      const url = await getDownloadURL(ref);

      const dref = doc(db, "manifests", subject);
      const snap = await getDoc(dref);
      const meta = {
        name: fileName,
        path,
        url,
        count: preview.length,
        createdAt: serverTimestamp(),
      };

      if (snap.exists()) {
        const data = snap.data() || {};
        const list = Array.isArray(data.parts) ? data.parts : [];
        list.push(meta);
        await setDoc(dref, { subject, parts: list, updatedAt: serverTimestamp() }, { merge: true });
      } else {
        await setDoc(dref, { subject, parts: [meta], createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
      }

      alert(`✅ Imported ${preview.length} items → ${fileName}`);
      setRows([]);
      setPreview([]);
      setPartName("");
      fetchParts(subject);
    } catch (e) {
      console.error(e);
      alert("❌ Upload failed. See console for details.");
    } finally {
      setUploading(false);
    }
  };

  // Load manifest parts for a subject
  const fetchParts = async (subj) => {
    if (!subj) { setParts([]); return; }
    setLoadingParts(true);
    try {
      const dref = doc(db, "manifests", subj);
      const snap = await getDoc(dref);
      if (snap.exists()) {
        const data = snap.data() || {};
        const arr = Array.isArray(data.parts) ? data.parts : [];
        const sorted = [...arr].sort((a, b) => {
          const ta = a.createdAt?.seconds || 0;
          const tb = b.createdAt?.seconds || 0;
          return tb - ta;
        });
        setParts(sorted);
      } else {
        setParts([]);
      }
    } catch (e) {
      console.error("Failed to load parts:", e);
      setParts([]);
    } finally {
      setLoadingParts(false);
    }
  };

  useEffect(() => {
    fetchParts(subject);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subject]);

  // Delete a part (Storage + manifest)
  const deletePart = async (p) => {
    if (!subject || !p) return;
    const ok = confirm(`Delete part "${p.name}" for ${subject}? This cannot be undone.`);
    if (!ok) return;

    try {
      const ref = sRef(storage, p.path || p.url);
      await deleteObject(ref);

      const dref = doc(db, "manifests", subject);
      const snap = await getDoc(dref);
      if (!snap.exists()) return;
      const data = snap.data() || {};
      const next = (Array.isArray(data.parts) ? data.parts : []).filter(x => x.name !== p.name);
      await setDoc(dref, { parts: next, updatedAt: serverTimestamp() }, { merge: true });

      fetchParts(subject);
      alert(`🗑️ Deleted ${p.name}`);
    } catch (e) {
      console.error("Delete failed:", e);
      alert("❌ Delete failed. See console for details.");
    }
  };

  // ---- EDIT PART FLOW ---------------------------------------

  // 1) Start editing: download JSON and open editor
  const startEdit = async (p) => {
    try {
      const res = await fetch(p.url);
      const data = await res.json();
      const list = Array.isArray(data) ? data : (data.questions || []);
      setEditingPart(p);
      setEditData(list.map((q, i) => ({
        id: q.id || `${subject}-${i + 1}`,
        number: q.number || i + 1,
        question: q.question || "",
        options: q.options || {},
        answer: q.answer || "",
        explanation: q.explanation || "",
        topic: q.topic || q.section || q.category || "",
        image: q.image || "",
      })));
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (e) {
      console.error("Failed to load part:", e);
      alert("Could not load this part for editing.");
    }
  };

  // 2) Change handlers for edit rows
  const updateEditRow = (idx, field, value) => {
    setEditData(prev => {
      const next = [...prev];
      const row = { ...next[idx] };
      if (field.startsWith("opt.")) {
        const key = field.split(".")[1]; // A/B/C/D/E
        row.options = { ...row.options, [key]: value };
        if (!value) delete row.options[key];
      } else {
        row[field] = value;
      }
      next[idx] = row;
      return next;
    });
  };

  // 3) Save edited part (overwrite the same file in Storage)
  const saveEdit = async () => {
    if (!editingPart) return;
    // Validate before save
    const { errors, cleaned } = validateBank(
      editData.map((q, i) => ({
        ...q,
        number: q.number || i + 1,
        answer: (q.answer || "").toString().trim().toUpperCase(),
      }))
    );
    if (errors.length) {
      alert("Please fix these issues before saving:\n" + errors.slice(0, 10).join("\n"));
      return;
    }

    setEditSaving(true);
    try {
      const content = JSON.stringify(cleaned, null, 2);
      const ref = sRef(storage, editingPart.path || editingPart.url);
      await uploadString(ref, content, "raw"); // overwrite

      // Optionally update the count in manifest (in case it changed)
      const dref = doc(db, "manifests", subject);
      const snap = await getDoc(dref);
      if (snap.exists()) {
        const data = snap.data() || {};
        const arr = Array.isArray(data.parts) ? data.parts : [];
        const next = arr.map((x) =>
          x.name === editingPart.name ? { ...x, count: cleaned.length, updatedAt: serverTimestamp() } : x
        );
        await setDoc(dref, { parts: next, updatedAt: serverTimestamp() }, { merge: true });
      }

      alert("✅ Changes saved.");
      setEditingPart(null);
      setEditData([]);
      await fetchParts(subject);
    } catch (e) {
      console.error("Save failed:", e);
      alert("❌ Failed to save changes.");
    } finally {
      setEditSaving(false);
    }
  };

  const cancelEdit = () => {
    setEditingPart(null);
    setEditData([]);
  };

  // ---- UI ---------------------------------------------------
  return (
    <div>
      <h2 className="text-2xl font-bold mb-4">🛠️ Admin — Question Bank</h2>

      {/* If in edit mode, show editor first */}
      {editingPart ? (
        <div className="mb-8 p-4 rounded border dark:border-gray-700 bg-white dark:bg-gray-800">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-lg font-semibold">
              ✏️ Editing: <span className="font-mono">{editingPart.name}</span>
            </h3>
            <div className="flex gap-2">
              <button
                onClick={cancelEdit}
                className="px-3 py-1 rounded bg-gray-200 dark:bg-gray-700 hover:bg-gray-300"
              >
                Cancel
              </button>
              <button
                onClick={saveEdit}
                disabled={editSaving}
                className={`px-3 py-1 rounded ${editSaving ? "bg-blue-300 text-white" : "bg-blue-600 text-white hover:bg-blue-700"}`}
              >
                {editSaving ? "Saving…" : "Save Changes"}
              </button>
            </div>
          </div>

          <div className="overflow-x-auto rounded border dark:border-gray-700">
            <table className="min-w-full text-sm">
              <thead className="bg-gray-100 dark:bg-gray-800">
                <tr>
                  <th className="p-2 text-left">#</th>
                  <th className="p-2 text-left">Question</th>
                  <th className="p-2 text-left">A</th>
                  <th className="p-2 text-left">B</th>
                  <th className="p-2 text-left">C</th>
                  <th className="p-2 text-left">D</th>
                  <th className="p-2 text-left">E</th>
                  <th className="p-2 text-left">Ans</th>
                  <th className="p-2 text-left">Topic</th>
                  <th className="p-2 text-left">Image</th>
                </tr>
              </thead>
              <tbody>
                {editData.map((q, i) => (
                  <tr key={q.id || i} className="border-t dark:border-gray-700 align-top">
                    <td className="p-2 w-12">
                      <input
                        type="number"
                        className="w-16 border rounded px-1 py-0.5 dark:bg-gray-900"
                        value={q.number}
                        onChange={(e) => updateEditRow(i, "number", Number(e.target.value))}
                        title="Display number"
                      />
                    </td>
                    <td className="p-2 min-w-[280px]">
                      <textarea
                        className="w-full border rounded px-2 py-1 dark:bg-gray-900"
                        rows={3}
                        value={q.question}
                        onChange={(e) => updateEditRow(i, "question", e.target.value)}
                      />
                    </td>
                    {["A","B","C","D","E"].map((k) => (
                      <td key={k} className="p-2 min-w-[160px]">
                        <textarea
                          className="w-full border rounded px-2 py-1 dark:bg-gray-900"
                          rows={2}
                          value={q.options?.[k] ?? ""}
                          onChange={(e) => updateEditRow(i, `opt.${k}`, e.target.value)}
                          placeholder={`Option ${k}`}
                        />
                      </td>
                    ))}
                    <td className="p-2 w-20">
                      <input
                        className="w-16 border rounded px-2 py-1 dark:bg-gray-900"
                        value={q.answer}
                        onChange={(e) => updateEditRow(i, "answer", e.target.value.toUpperCase())}
                        placeholder="A/B/C/D/E"
                      />
                    </td>
                    <td className="p-2 min-w-[160px]">
                      <input
                        className="w-full border rounded px-2 py-1 dark:bg-gray-900"
                        value={q.topic ?? ""}
                        onChange={(e) => updateEditRow(i, "topic", e.target.value)}
                        placeholder="Topic/Section/Category"
                      />
                    </td>
                    <td className="p-2 min-w-[160px]">
                      <input
                        className="w-full border rounded px-2 py-1 dark:bg-gray-900"
                        value={q.image ?? ""}
                        onChange={(e) => updateEditRow(i, "image", e.target.value)}
                        placeholder="/images/... or https://"
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <p className="text-xs text-gray-600 dark:text-gray-400 mt-2">
            Tip: Leave Option E empty if you don’t need it. Answer must match one of the non-empty options (A–E).
          </p>
        </div>
      ) : null}

      {/* Normal controls appear below edit UI */}
      <h3 className="text-lg font-semibold mb-2">📤 Import New Questions</h3>
      <div className="grid gap-3 md:grid-cols-3 mb-4">
        <div className="p-4 rounded border dark:border-gray-700 bg-white dark:bg-gray-800">
          <label className="block text-sm font-medium mb-1">Subject</label>
          <input
            value={subject}
            onChange={(e) => setSubject(e.target.value.trim())}
            placeholder="e.g., Mathematics, English"
            className="w-full border rounded px-2 py-1 dark:bg-gray-900"
          />
        </div>

        <div className="p-4 rounded border dark:border-gray-700 bg-white dark:bg-gray-800">
          <label className="block text-sm font-medium mb-1">Import File (JSON / XLSX / CSV)</label>
          <input
            type="file"
            accept=".json,.xlsx,.csv"
            onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])}
            className="w-full"
          />
          <p className="text-xs text-gray-600 dark:text-gray-300 mt-2">
            Columns (flexible): Question, A, B, C, D, (E), Answer, Explanation, Topic, Image
          </p>
        </div>

        <div className="p-4 rounded border dark:border-gray-700 bg-white dark:bg-gray-800">
          <label className="block text-sm font-medium mb-1">Part Name (optional)</label>
          <input
            value={partName}
            onChange={(e) => setPartName(e.target.value)}
            placeholder="e.g., waec-2023-set-a"
            className="w-full border rounded px-2 py-1 dark:bg-gray-900"
          />
        </div>
      </div>

      {/* Preview + Import */}
      <div className="mb-3 flex items-center gap-2">
        <button
          onClick={uploadToCloud}
          disabled={!canImport}
          className={`px-4 py-2 rounded ${canImport ? "bg-blue-600 text-white hover:bg-blue-700" : "bg-blue-300 text-white cursor-not-allowed"}`}
        >
          Import & Publish
        </button>
        <span className="text-sm text-gray-600 dark:text-gray-300">
          {preview.length ? `${preview.length} items ready` : `No items yet`}
        </span>
      </div>

      {!preview.length ? (
        <p className="text-sm mb-6">Upload a file to preview it here.</p>
      ) : (
        <div className="overflow-x-auto rounded border dark:border-gray-700 mb-8">
          <table className="min-w-full text-sm">
            <thead className="bg-gray-100 dark:bg-gray-800">
              <tr>
                <th className="p-2 text-left">#</th>
                <th className="p-2 text-left">Question</th>
                <th className="p-2 text-left">A</th>
                <th className="p-2 text-left">B</th>
                <th className="p-2 text-left">C</th>
                <th className="p-2 text-left">D</th>
                <th className="p-2 text-left">Ans</th>
                <th className="p-2 text-left">Topic</th>
              </tr>
            </thead>
            <tbody>
              {preview.slice(0, 50).map((q, i) => (
                <tr key={q.id || i} className="border-t dark:border-gray-700">
                  <td className="p-2">{q.number}</td>
                  <td className="p-2 max-w-xl">{q.question}</td>
                  <td className="p-2">{q.options?.A ?? ""}</td>
                  <td className="p-2">{q.options?.B ?? ""}</td>
                  <td className="p-2">{q.options?.C ?? ""}</td>
                  <td className="p-2">{q.options?.D ?? ""}</td>
                  <td className="p-2 font-semibold">{q.answer}</td>
                  <td className="p-2">{q.topic ?? ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {preview.length > 50 && (
            <p className="text-xs p-2 text-gray-600 dark:text-gray-300">Showing first 50 of {preview.length}…</p>
          )}
        </div>
      )}

      {/* Parts Manager */}
      <div className="flex items-center justify-between mb-2">
        <h3 className="text-lg font-semibold">📦 Published Parts {subject ? `— ${subject}` : ""}</h3>
        <button
          onClick={() => fetchParts(subject)}
          disabled={!subject || loadingParts}
          className={`px-3 py-1 rounded ${subject ? "bg-gray-200 dark:bg-gray-700 hover:bg-gray-300" : "bg-gray-300 dark:bg-gray-700/50 cursor-not-allowed"}`}
        >
          Refresh
        </button>
      </div>

      {!subject ? (
        <p className="text-sm">Pick a subject to view its published parts.</p>
      ) : loadingParts ? (
        <p className="text-sm">Loading parts…</p>
      ) : parts.length === 0 ? (
        <p className="text-sm">No parts published yet for this subject.</p>
      ) : (
        <div className="overflow-x-auto rounded border dark:border-gray-700">
          <table className="min-w-full text-sm">
            <thead className="bg-gray-100 dark:bg-gray-800">
              <tr>
                <th className="p-2 text-left">Part</th>
                <th className="p-2 text-left">Count</th>
                <th className="p-2 text-left">Created</th>
                <th className="p-2 text-left">Actions</th>
              </tr>
            </thead>
            <tbody>
              {parts.map((p, i) => {
                const created =
                  (p.createdAt?.seconds && new Date(p.createdAt.seconds * 1000).toLocaleString()) ||
                  "—";
                return (
                  <tr key={p.name || i} className="border-t dark:border-gray-700">
                    <td className="p-2">
                      <div className="flex items-center gap-2">
                        <a className="text-blue-600 hover:underline" href={p.url} target="_blank" rel="noreferrer">
                          {p.name || "(unnamed)"}
                        </a>
                        <span className="text-xs text-gray-500">({p.path || "no path"})</span>
                      </div>
                    </td>
                    <td className="p-2">{p.count ?? "—"}</td>
                    <td className="p-2">{created}</td>
                    <td className="p-2">
                      <div className="flex flex-wrap gap-2">
                        <button
                          onClick={() => startEdit(p)}
                          className="px-3 py-1 rounded bg-amber-500 text-white hover:bg-amber-600"
                          title="Edit this part inline"
                        >
                          Edit
                        </button>
                        <button
                          onClick={() => deletePart(p)}
                          className="px-3 py-1 rounded bg-red-600 text-white hover:bg-red-700"
                          title="Delete this part from Storage and manifest"
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

