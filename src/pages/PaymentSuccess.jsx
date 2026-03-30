import React, { useEffect, useMemo, useState } from "react";
import { auth, db } from "../firebase";
import { doc, setDoc, serverTimestamp } from "firebase/firestore";

// Simple spinner
function Spinner() {
  return (
    <div className="animate-spin w-6 h-6 border-2 border-blue-600 border-t-transparent rounded-full" />
  );
}

export default function PaymentSuccess() {
  const [status, setStatus] = useState({ loading: true, ok: false, message: "" });

  const { reference, plan } = useMemo(() => {
    const params = new URLSearchParams(window.location.search);
    const ref = params.get("reference") || "";
    const rawPlan = (params.get("plan") || "student").toLowerCase();
    const p = ["student", "parent", "school"].includes(rawPlan) ? rawPlan : "student";
    return { reference: ref, plan: p };
  }, []);

  useEffect(() => {
    (async () => {
      if (!reference) {
        setStatus({ loading: false, ok: false, message: "Missing payment reference in URL." });
        return;
      }

      try {
        // 1) Verify with your Firebase Function
        const r = await fetch(`/api/paystack/verify?reference=${encodeURIComponent(reference)}`);
        const json = await r.json();

        if (json?.status !== "success" || !json?.verified) {
          setStatus({
            loading: false,
            ok: false,
            message:
              "Payment is not verified yet. Please wait a moment or refresh this page.",
          });
          return;
        }

        // 2) (Defense-in-depth) Mark subscription in Firestore (client-side fallback).
        // The server already writes on verification, but this ensures the UI updates even if
        // metadata didn't carry UID on hosted payment page.
        const uid = auth.currentUser?.uid || null;
        if (uid) {
          await setDoc(
            doc(db, "users", uid, "meta", "subscription"),
            {
              plan,
              provider: "paystack",
              status: "active",
              renewedAt: serverTimestamp(),
              lastReference: reference,
            },
            { merge: true }
          );
        }

        setStatus({
          loading: false,
          ok: true,
          message: `Payment verified! Your ${plan} plan is now active.`,
        });

        // Optional: you could also write a local “subscribed” flag if you want:
        // localStorage.setItem("smartTutorSubscribed", JSON.stringify({ plan, ts: Date.now() }));

      } catch (e) {
        console.error(e);
        setStatus({
          loading: false,
          ok: false,
          message:
            "We couldn’t confirm your payment due to a network error. Please try again or contact support with your reference.",
        });
      }
    })();
  }, [reference, plan]);

  return (
    <div className="max-w-lg mx-auto bg-white dark:bg-gray-800 p-6 rounded shadow">
      <div className="mb-4">
        <h2 className="text-2xl font-bold">Payment Status</h2>
        <p className="text-sm text-gray-600 dark:text-gray-300">
          Plan: <b className="uppercase">{plan}</b>
        </p>
        <p className="text-xs text-gray-500">Reference: {reference || "—"}</p>
      </div>

      {status.loading ? (
        <div className="flex items-center gap-3">
          <Spinner />
          <span>Verifying your payment…</span>
        </div>
      ) : status.ok ? (
        <>
          <div className="p-4 rounded border border-emerald-600 bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-300">
            <p className="font-semibold">🎉 Payment Successful!</p>
            <p>Your SmartTutor {plan} plan is now active. You can start learning right away.</p>
          </div>

          <div className="mt-4 flex gap-2">
            <a
              href="/"
              className="px-4 py-2 rounded bg-blue-600 text-white hover:bg-blue-700"
              title="Go to Dashboard"
            >
              Go to Dashboard
            </a>
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                // quick nav to Quiz via local flag if you use the existing page switcher
                localStorage.setItem("selectedSubject", localStorage.getItem("selectedSubject") || "Mathematics");
                window.location.href = "/"; // App will render Dashboard; user can click Take Quiz
              }}
              className="px-4 py-2 rounded bg-indigo-600 text-white hover:bg-indigo-700"
              title="Start a Quiz"
            >
              Start a Quiz
            </a>
          </div>

          <p className="mt-3 text-xs text-gray-500">
            If you have any issues, please email <b>support@smarttutor.ng</b> with your payment reference.
          </p>
        </>
      ) : (
        <div className="p-4 rounded border border-red-600 bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-300">
          <p className="font-semibold">Payment Not Verified</p>
          <p>{status.message}</p>
          <div className="mt-3">
            <a
              href="/"
              className="px-3 py-2 rounded bg-gray-200 dark:bg-gray-700 hover:bg-gray-300"
            >
              Back to Dashboard
            </a>
          </div>
        </div>
      )}
    </div>
  );
}
