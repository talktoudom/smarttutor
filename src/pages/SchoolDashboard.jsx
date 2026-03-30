import React, { useEffect, useMemo, useState } from "react";

const MAX_SCHOOL_SEATS = 50;              // ← plan seat limit (starter)
const PAYSTACK_SCHOOL = "https://paystack.shop/pay/smarttutor-school";

function Pill({ children }) {
  return (
    <span className="px-2 py-1 text-xs rounded bg-gray-200 dark:bg-gray-700">
      {children}
    </span>
  );
}

export default function SchoolDashboard({ setActivePage }) {
  // Persist a simple school object in localStorage for now
  const [data, setData] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("schoolData") || "null") || {
        name: "Your School",
        classes: [{ id: "c-1", name: "SS1A" }],
        students: [], // {id,name,klassId,email}
        plan: { name: "School (Starter)", status: "active" },
      };
    } catch {
      return { name: "Your School", classes: [], students: [], plan: { name: "School (Starter)", status: "active" } };
    }
  });

  useEffect(() => {
    localStorage.setItem("schoolData", JSON.stringify(data));
  }, [data]);

  const seatsUsed = data.students.length;
  const seatsLeft = Math.max(0, MAX_SCHOOL_SEATS - seatsUsed);

  // UI state
  const [tab, setTab] = useState("Students"); // Students | Classes | Analytics | Billing
  const [showAddStudent, setShowAddStudent] = useState(false);
  const [newStudent, setNewStudent] = useState({ name: "", email: "", klassId: "" });

  const addClass = () => {
    const name = prompt("Enter class name (e.g., JSS2B):");
    if (!name) return;
    const c = { id: crypto?.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`, name: name.trim() };
    setData((prev) => ({ ...prev, classes: [...prev.classes, c] }));
  };

  const removeClass = (id) => {
    if (!confirm("Delete this class? Students will become unassigned.")) return;
    setData((prev) => ({
      ...prev,
      classes: prev.classes.filter((c) => c.id !== id),
      students: prev.students.map((s) => (s.klassId === id ? { ...s, klassId: "" } : s)),
    }));
  };

  const addStudent = () => {
    if (!newStudent.name.trim()) return alert("Student name required.");
    if (seatsUsed >= MAX_SCHOOL_SEATS) return alert("Seat limit reached — upgrade plan.");

    const s = {
      id: crypto?.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`,
      name: newStudent.name.trim(),
      email: newStudent.email.trim(),
      klassId: newStudent.klassId || "",
      createdAt: Date.now(),
    };
    setData((prev) => ({ ...prev, students: [...prev.students, s] }));
    setShowAddStudent(false);
    setNewStudent({ name: "", email: "", klassId: "" });
  };

  const removeStudent = (id) => {
    if (!confirm("Remove this student from your subscription?")) return;
    setData((prev) => ({ ...prev, students: prev.students.filter((s) => s.id !== id) }));
  };

  const classMap = useMemo(() => {
    const m = new Map();
    data.classes.forEach((c) => m.set(c.id, c.name));
    return m;
  }, [data.classes]);

  const studentsByClass = useMemo(() => {
    const m = new Map();
    data.classes.forEach((c) => m.set(c.id, 0));
    data.students.forEach((s) => m.set(s.klassId, (m.get(s.klassId) || 0) + 1));
    return m;
  }, [data.classes, data.students]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold">🏫 School Dashboard</h2>
          <p className="text-sm text-gray-600 dark:text-gray-300">
            Manage classes, students, analytics and billing.
          </p>
        </div>
        <div className="flex gap-2">
          <a
            href={PAYSTACK_SCHOOL}
            className="px-3 py-2 rounded bg-emerald-600 text-white hover:bg-emerald-700"
            title="Pay with Paystack"
          >
            Manage / Renew Plan
          </a>
          <button
            onClick={() => setActivePage && setActivePage("Pricing")}
            className="px-3 py-2 rounded bg-gray-200 dark:bg-gray-700 hover:bg-gray-300"
          >
            Pricing
          </button>
        </div>
      </div>

      {/* Plan + Seats summary */}
      <div className="grid gap-3 md:grid-cols-3">
        <div className="p-4 rounded border dark:border-gray-700 bg-white dark:bg-gray-800">
          <p className="text-sm text-gray-600 dark:text-gray-300">Plan</p>
          <p className="text-xl font-semibold">{data.plan?.name}</p>
          <p className="text-xs text-gray-500">Status: {data.plan?.status || "active"}</p>
        </div>
        <div className="p-4 rounded border dark:border-gray-700 bg-white dark:bg-gray-800">
          <p className="text-sm text-gray-600 dark:text-gray-300">Seats Used</p>
          <p className="text-xl font-semibold">{seatsUsed} / {MAX_SCHOOL_SEATS}</p>
          <div className="h-2 w-full bg-gray-200 dark:bg-gray-700 rounded mt-2">
            <div
              className="h-2 bg-purple-600 rounded"
              style={{ width: `${(seatsUsed / MAX_SCHOOL_SEATS) * 100}%` }}
            />
          </div>
        </div>
        <div className="p-4 rounded border dark:border-gray-700 bg-white dark:bg-gray-800">
          <p className="text-sm text-gray-600 dark:text-gray-300">Quick Actions</p>
          <div className="flex gap-2 mt-2">
            <button
              onClick={() => setShowAddStudent(true)}
              className="px-3 py-2 rounded bg-blue-600 text-white hover:bg-blue-700"
            >
              Add Student
            </button>
            <button
              onClick={addClass}
              className="px-3 py-2 rounded bg-indigo-600 text-white hover:bg-indigo-700"
            >
              Add Class
            </button>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2">
        {["Students", "Classes", "Analytics", "Billing"].map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-3 py-2 rounded ${
              tab === t ? "bg-gray-900 text-white" : "bg-gray-200 dark:bg-gray-700"
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {/* Students */}
      {tab === "Students" && (
        <div className="p-4 rounded border dark:border-gray-700 bg-white dark:bg-gray-800">
          {data.students.length === 0 ? (
            <p className="text-sm text-gray-600 dark:text-gray-300">
              No students yet. Click <b>Add Student</b> to begin.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full text-sm">
                <thead className="bg-gray-100 dark:bg-gray-800">
                  <tr>
                    <th className="text-left p-2">Name</th>
                    <th className="text-left p-2">Email</th>
                    <th className="text-left p-2">Class</th>
                    <th className="text-left p-2">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {data.students.map((s) => (
                    <tr key={s.id} className="border-t dark:border-gray-700">
                      <td className="p-2">{s.name}</td>
                      <td className="p-2">{s.email || "—"}</td>
                      <td className="p-2">{classMap.get(s.klassId) || "—"}</td>
                      <td className="p-2">
                        <div className="flex gap-2">
                          <button
                            onClick={() => setActivePage && setActivePage("Progress Tracker")}
                            className="px-3 py-1 rounded bg-gray-200 dark:bg-gray-700 hover:bg-gray-300"
                          >
                            Progress
                          </button>
                          <button
                            onClick={() => removeStudent(s.id)}
                            className="px-3 py-1 rounded bg-red-600 text-white hover:bg-red-700"
                          >
                            Remove
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t dark:border-gray-700">
                    <td className="p-2 font-semibold" colSpan={4}>
                      Seats left: {seatsLeft}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Classes */}
      {tab === "Classes" && (
        <div className="p-4 rounded border dark:border-gray-700 bg-white dark:bg-gray-800">
          {data.classes.length === 0 ? (
            <p className="text-sm text-gray-600 dark:text-gray-300">
              No classes yet. Click <b>Add Class</b>.
            </p>
          ) : (
            <div className="grid gap-3 md:grid-cols-3">
              {data.classes.map((c) => (
                <div key={c.id} className="p-3 rounded border dark:border-gray-700 bg-gray-50 dark:bg-gray-900/20">
                  <p className="font-semibold">{c.name}</p>
                  <p className="text-xs text-gray-600 dark:text-gray-300">
                    Students: <b>{studentsByClass.get(c.id) || 0}</b>
                  </p>
                  <div className="mt-2 flex gap-2">
                    <button
                      onClick={() => alert("Assign students flow — to be wired to Firestore later")}
                      className="px-3 py-1 rounded bg-indigo-600 text-white hover:bg-indigo-700 text-sm"
                    >
                      Assign Students
                    </button>
                    <button
                      onClick={() => removeClass(c.id)}
                      className="px-3 py-1 rounded bg-red-600 text-white hover:bg-red-700 text-sm"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Analytics (very simple placeholders for now) */}
      {tab === "Analytics" && (
        <div className="p-4 rounded border dark:border-gray-700 bg-white dark:bg-gray-800">
          <h3 className="text-lg font-semibold mb-2">School Analytics</h3>
          <div className="grid gap-3 md:grid-cols-3">
            <div className="p-3 rounded border dark:border-gray-700 bg-gray-50 dark:bg-gray-900/20">
              <p className="text-sm text-gray-600 dark:text-gray-300">Total Students</p>
              <p className="text-2xl font-bold">{data.students.length}</p>
            </div>
            <div className="p-3 rounded border dark:border-gray-700 bg-gray-50 dark:bg-gray-900/20">
              <p className="text-sm text-gray-600 dark:text-gray-300">Classes</p>
              <p className="text-2xl font-bold">{data.classes.length}</p>
            </div>
            <div className="p-3 rounded border dark:border-gray-700 bg-gray-50 dark:bg-gray-900/20">
              <p className="text-sm text-gray-600 dark:text-gray-300">Seats Left</p>
              <p className="text-2xl font-bold">{seatsLeft}</p>
            </div>
          </div>
          <p className="text-xs text-gray-500 mt-3">
            (Charts and cohort stats will appear here when connected to Firestore.)
          </p>
        </div>
      )}

      {/* Billing */}
      {tab === "Billing" && (
        <div className="p-4 rounded border dark:border-gray-700 bg-white dark:bg-gray-800">
          <h3 className="text-lg font-semibold mb-2">Billing</h3>
          <p className="text-sm text-gray-600 dark:text-gray-300">
            Current plan: <b>{data.plan?.name}</b> • Status: <Pill>{data.plan?.status || "active"}</Pill>
          </p>
          <div className="mt-3 flex gap-2">
            <a
              href={PAYSTACK_SCHOOL}
              className="px-3 py-2 rounded bg-emerald-600 text-white hover:bg-emerald-700"
            >
              Renew / Manage with Paystack
            </a>
            <button
              onClick={() => alert("Connect Firestore billing metadata later")}
              className="px-3 py-2 rounded bg-gray-200 dark:bg-gray-700 hover:bg-gray-300"
            >
              Sync Billing Status
            </button>
          </div>
        </div>
      )}

      {/* Add student modal */}
      {showAddStudent && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white dark:bg-gray-800 rounded shadow p-4">
            <h4 className="text-lg font-semibold mb-3">Add Student</h4>
            <label className="block mb-2 text-sm">Full name</label>
            <input
              className="w-full border rounded px-3 py-2 mb-3 dark:bg-gray-800"
              value={newStudent.name}
              onChange={(e) => setNewStudent((s) => ({ ...s, name: e.target.value }))}
              placeholder="e.g., Chukwu Emeka"
            />
            <label className="block mb-2 text-sm">Email (optional)</label>
            <input
              className="w-full border rounded px-3 py-2 mb-3 dark:bg-gray-800"
              value={newStudent.email}
              onChange={(e) => setNewStudent((s) => ({ ...s, email: e.target.value }))}
              placeholder="e.g., student@mail.com"
              type="email"
            />
            <label className="block mb-2 text-sm">Class</label>
            <select
              className="w-full border rounded px-3 py-2 mb-3 dark:bg-gray-800"
              value={newStudent.klassId}
              onChange={(e) => setNewStudent((s) => ({ ...s, klassId: e.target.value }))}
            >
              <option value="">Unassigned</option>
              {data.classes.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>

            <div className="flex justify-end gap-2">
              <button onClick={() => setShowAddStudent(false)} className="px-3 py-2 rounded bg-gray-200 dark:bg-gray-700 hover:bg-gray-300">Cancel</button>
              <button onClick={addStudent} className="px-3 py-2 rounded bg-blue-600 text-white hover:bg-blue-700">Save</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export { MAX_SCHOOL_SEATS };
