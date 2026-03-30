// src/lib/partnerRef.js
import { AFF_ENABLED } from "./affConfig";

/**
 * Store a partner/association code in a 90-day cookie.
 * Called automatically by setPartnerCookieFromUrl(), but you can call it manually too.
 */
export function setPartnerCookie(code) {
  if (!AFF_ENABLED || typeof document === "undefined" || !code) return;
  const expires = new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toUTCString();
  const secure = typeof location !== "undefined" && location.protocol === "https:" ? "; secure" : "";
  document.cookie = `st_partner=${encodeURIComponent(String(code).trim())}; path=/; samesite=lax${secure}; expires=${expires}`;
}

/**
 * Read the partner/association code from the cookie.
 * @returns {string|null}
 */
export function readPartnerCookie() {
  if (typeof document === "undefined") return null;
  const m = document.cookie.match(/(?:^|;\s*)st_partner=([^;]+)/);
  return m ? decodeURIComponent(m[1]) : null;
}

/**
 * One-liner to capture ?ref=CODE from the URL and persist it in a cookie.
 * Call this once at app start (e.g., in src/main.jsx) — it’s a no-op if no ?ref is present.
 */
export function setPartnerCookieFromUrl() {
  if (!AFF_ENABLED || typeof window === "undefined") return;
  try {
    const url = new URL(window.location.href);
    const ref = url.searchParams.get("ref");
    if (ref) setPartnerCookie(ref);
  } catch {
    /* ignore */
  }
}

/**
 * (Optional) Clear the cookie — handy for local testing.
 */
export function clearPartnerCookie() {
  if (typeof document === "undefined") return;
  document.cookie = "st_partner=; path=/; max-age=0; samesite=lax";
}
