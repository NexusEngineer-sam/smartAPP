"use client";

import { useEffect, useState } from "react";

type AppVersion = { version?: string; message?: string };

const APP_VERSION = "1.0.0";
const CHECK_INTERVAL = 5 * 60 * 1000;

export default function AppUpdateChecker() {
  const [update, setUpdate] = useState<AppVersion | null>(null);
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    let active = true;
    const check = async () => {
      if (!navigator.onLine) return;
      setChecking(true);
      try {
        const response = await fetch(`/app-version.json?t=${Date.now()}`, {
          cache: "no-store",
          headers: { "Cache-Control": "no-cache" },
        });
        if (!response.ok) return;
        const latest: AppVersion = await response.json();
        if (!latest.version || !active) return;
        const installed = localStorage.getItem("nexus-app-version") || APP_VERSION;
        if (!installed) {
          localStorage.setItem("nexus-app-version", latest.version);
          return;
        }
        if (installed !== latest.version) setUpdate(latest);
      } catch {
        // Keep the app usable when offline or the version endpoint is unavailable.
      } finally {
        if (active) setChecking(false);
      }
    };

    void check();
    const timer = window.setInterval(check, CHECK_INTERVAL);
    window.addEventListener("online", check);
    return () => {
      active = false;
      window.clearInterval(timer);
      window.removeEventListener("online", check);
    };
  }, []);

  if (!update) return null;

  const refresh = () => {
    localStorage.setItem("nexus-app-version", update.version || "");
    window.location.reload();
  };

  return (
    <div role="status" aria-live="polite" style={{
      position: "fixed", zIndex: 10000, left: 12, right: 12, bottom: 16,
      maxWidth: 520, margin: "0 auto", padding: "14px 16px",
      background: "#1769e0", color: "#fff", borderRadius: 16,
      boxShadow: "0 8px 30px rgba(0,0,0,.22)", display: "flex",
      alignItems: "center", justifyContent: "space-between", gap: 12,
      fontFamily: "inherit"
    }}>
      <div style={{ minWidth: 0 }}>
        <div style={{ fontWeight: 700, fontSize: 14 }}>NEXUS imeboreshwa</div>
        <div style={{ fontSize: 12, opacity: .94, marginTop: 3 }}>
          {update.message || "Toleo jipya linapatikana. Refresh ili kupata maboresho."}
        </div>
      </div>
      <button onClick={refresh} disabled={checking} style={{
        flexShrink: 0, border: 0, borderRadius: 10, padding: "10px 13px",
        background: "#fff", color: "#1458b8", fontWeight: 700, cursor: "pointer"
      }}>Update</button>
    </div>
  );
}
