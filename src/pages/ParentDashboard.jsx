import React, { useEffect, useMemo, useState } from "react";

const MAX_PARENT_SEATS = 3;               // ← plan seat limit (starter)
const PAYSTACK_PARENT = "https://paystack.shop/pay/smarttutor-parent";

function TextInput({ label, value, onChange, placeholder, type = "text" }) {
  return (
    <label className="block mb-3">
      <span className="text-sm text-gray-700 dark:text-gray-200">{label}</span>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="mt-1 w-full border rounded px-3 py-2 dark:bg-gray-800"
      />
    </label>
  );
}

export default function ParentDashboard({ setActivePage }) {
  // Load/save children to localStorage (fake until Firestore is wired)
  const [children, setChildren] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("parentChildren") || "[]");
    } catch {
      return [];
    }
  });

  useEffect(() => {
    localStorage.setItem("parentChildren", JSON.stringify(children));
  }, [children]);

  // Simple “plan” stub — later read from Firestore subscriptions
  const [plan, setPlan] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("parentPlan") || "null");
    } catch {
      return null;
    }
  });

  // Add-child modal
  const [showAdd, setShowAdd] = useState(false);
  const [newName, setNewName] = useState("");
  const [newClass, setNewClass] = useState("");
  const [newEmail, setNewEmail] = useState("");

  const seatsUsed = children.length;
  const seatsLeft = Math.max(0, MAX_PARENT_SEATS - seatsUsed);

  const canAdd = seatsUsed < MAX_PARENT_SEATS;

  const addChild = () => {
    if (!newName.trim()) return alert("Please enter a name.");
    if (!canAdd) return alert("Seat limit reached. Upgrade or remove a child.");

    const child = {
      id: crypto?.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`,
      name: newName.trim(),
      class: newClass.trim(),
      email: newEmail.trim() || undefined,
      createdAt: Date.now(),
    };
    setChildren((prev) => [...prev, child]);
    setShowAdd(false);
    setNewName(""); setNewClass(""); setNewEmail("");
  };

  const removeChild = (id) => {
    if (!confirm("Remove this child from your account?")) return;
    setChildren((prev) => prev.filter((c) => c.id !== id));
  };

  const goPricing = () => setActivePage && setActivePage("Pricing");
  const goAttempts = () => setActivePage && setActivePage("Attempt History");
  const goProgress = () => setActivePage && setActivePage("Progress Tracker");

  // Basic “household activity” snapshot (local attemptHistory)
  const allAttempts = useMemo(() => {
    try {
      return JSON.parse(localStorage.getItem("attemptHistory") || "[]");
    } catch {
      return [];
    }
  }, []);

  const recent = allAttempts.slice(-5).reverse();

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold">👨‍👩‍👧 Parent Dashboard</h2>
          <p className="text-sm text-gray-600 dark:text-gray-300">
            Manage your children, monitor progress, and handle billing.
          </p>
        </div>
        <div className="flex gap-2">
          <a
            href={PAYSTACK_PARENT}
            className="px-3 py-2 rounded bg-emerald-600 text-white hover:bg-emerald-700"
            title="Pay with Paystack"
          >
            Manage / Renew Plan
          </a>
          <button
            onClick={goPricing}
            className="px-3 py-2 rounded bg-gray-200 dark:bg-gray-700 hover:bg-gray-300"
          >
            Pricing
          </button>
        </div>
      </div>

      {/* Plan + Seats */}
      <div className="grid gap-3 md:grid-cols-3">
        <div className="p-4 rounded border dark:border-gray-700 bg-white dark:bg-gray-800">
          <p className="text-sm text-gray-600 dark:text-gray-300">Plan</p>
          <p className="text-xl font-semibold">
            {plan?.name || "Parent (Starter)"}
          </p>
          <p className="text-xs text-gray-500">
            Seats: {MAX_PARENT_SEATS} • Status: {plan?.status || "active"}
          </p>
        </div>
        <div className="p-4 rounded border dark:border-gray-700 bg-white dark:bg-gray-800">
          <p className="text-sm text-gray-600 dark:text-gray-300">Seats Used</p>
          <p className="text-xl font-semibold">{seatsUsed} / {MAX_PARENT_SEATS}</p>
          <div className="h-2 w-full bg-gray-200 dark:bg-gray-700 rounded mt-2">
            <div
              className="h-2 bg-blue-600 rounded"
              style={{ width: `${(seatsUsed / MAX_PARENT_SEATS) * 100}%` }}
            />
          </div>
        </div>
        <div className="p-4 rounded border dark:border-gray-700 bg-white dark:bg-gray-800">
          <p className="text-sm text-gray-600 dark:text-gray-300">Quick Links</p>
          <div className="flex gap-2 mt-2">
            <button onClick={goAttempts} className="px-3 py-2 rounded bg-indigo-600 text-white hover:bg-indigo-700">Attempts</button>
            <button onClick={goProgress} className="px-3 py-2 rounded bg-blue-600 text-white hover:bg-blue-700">Progress</button>
          </div>
        </div>
      </div>

      {/* Children list */}
      <div className="p-4 rounded border dark:border-gray-700 bg-white dark:bg-gray-800">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-lg font-semibold">Children</h3>
          <button
            onClick={() => setShowAdd(true)}
            className={`px-3 py-2 rounded ${canAdd ? "bg-blue-600 hover:bg-blue-700" : "bg-blue-300 cursor-not-allowed"} text-white`}
            disabled={!canAdd}
            title={canAdd ? "Add a child" : "Seat limit reached"}
          >
            Add Child
          </button>
        </div>

        {children.length === 0 ? (
          <p className="text-sm text-gray-600 dark:text-gray-300">
            No children added yet. Click <b>Add Child</b> to start.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead className="bg-gray-100 dark:bg-gray-800">
                <tr>
                  <th className="text-left p-2">Name</th>
                  <th className="text-left p-2">Class</th>
                  <th className="text-left p-2">Email</th>
                  <th className="text-left p-2">Actions</th>
                </tr>
              </thead>
              <tbody>
                {children.map((c) => (
                  <tr key={c.id} className="border-t dark:border-gray-700">
                    <td className="p-2">{c.name}</td>
                    <td className="p-2">{c.class || "—"}</td>
                    <td className="p-2">{c.email || "—"}</td>
                    <td className="p-2">
                      <div className="flex gap-2">
                        <button
                          onClick={() => setActivePage && setActivePage("Progress Tracker")}
                          className="px-3 py-1 rounded bg-gray-200 dark:bg-gray-700 hover:bg-gray-300"
                          title="View progress (global for now)"
                        >
                          View Progress
                        </button>
                        <button
                          onClick={() => removeChild(c.id)}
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

      {/* Recent household activity (local only) */}
      <div className="p-4 rounded border dark:border-gray-700 bg-white dark:bg-gray-800">
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-lg font-semibold">Recent Activity</h3>
          <button
            onClick={goAttempts}
            className="px-3 py-1 rounded bg-gray-200 dark:bg-gray-700 hover:bg-gray-300"
          >
            View All Attempts
          </button>
        </div>
        {recent.length === 0 ? (
          <p className="text-sm text-gray-600 dark:text-gray-300">No attempts yet.</p>
        ) : (
          <ul className="text-sm">
            {recent.map((a) => (
              <li key={a.id || a.timestamp} className="py-1 border-b dark:border-gray-700">
                <b>{a.subject}</b> — {a.score}% <span className="text-xs text-gray-500">({new Date(a.timestamp).toLocaleString()})</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Add child modal */}
      {showAdd && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white dark:bg-gray-800 rounded shadow p-4">
            <h4 className="text-lg font-semibold mb-3">Add Child</h4>
            <TextInput label="Full name" value={newName} onChange={setNewName} placeholder="e.g., Adeyemi Johnson" />
            <TextInput label="Class (optional)" value={newClass} onChange={setNewClass} placeholder="e.g., JSS3" />
            <TextInput label="Email (optional)" value={newEmail} onChange={setNewEmail} placeholder="e.g., child@mail.com" type="email" />
            <div className="flex justify-end gap-2 mt-2">
              <button onClick={() => setShowAdd(false)} className="px-3 py-2 rounded bg-gray-200 dark:bg-gray-700 hover:bg-gray-300">Cancel</button>
              <button onClick={addChild} className="px-3 py-2 rounded bg-blue-600 text-white hover:bg-blue-700">Save</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export { MAX_PARENT_SEATS };
