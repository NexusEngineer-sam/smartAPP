"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, Sparkles, ShieldCheck, BookOpen, Wallet, Search } from "lucide-react";

type AppVersion = { version?: string; title?: string; message?: string; features?: string[] };

const FALLBACK_VERSION = "1.0.0";
const CHECK_INTERVAL = 5 * 60 * 1000;

const featureIcons = [ShieldCheck, BookOpen, Sparkles, Wallet, Search];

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
        const installed = localStorage.getItem("nexus-app-version") || FALLBACK_VERSION;
        if (installed !== latest.version) setUpdate(latest);
      } catch {
        // The app remains usable if the version endpoint is unavailable.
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

  const agree = () => {
    if (!update.version) return;
    localStorage.setItem("nexus-app-version", update.version);
    setUpdate(null);
    // Refresh the installed PWA after the user accepts so the newly deployed
    // application bundles are loaded instead of continuing on the old page.
    window.location.reload();
  };

  const features = update.features || [
    "Ulinzi bora wa usajili wa Push Notifications.",
    "Maboresho ya utendaji na uthabiti wa programu.",
    "Short Notes na Practice Quiz ndani ya Campus Guide.",
    "Muhtasari wa matumizi ya fedha kwa siku 7 na makundi ya matumizi.",
    "Utafutaji ulioboreshwa wa biashara na matangazo ndani ya Business Center.",
  ];

  return (
    <div role="presentation" style={{
      position: "fixed", inset: 0, zIndex: 20000, background: "rgba(8,18,38,.72)",
      backdropFilter: "blur(7px)", display: "grid", placeItems: "center",
      padding: 16, fontFamily: "inherit"
    }}>
      <section role="dialog" aria-modal="true" aria-labelledby="nexus-update-title" aria-describedby="nexus-update-description" style={{
        width: "100%", maxWidth: 470, maxHeight: "min(90dvh, 760px)", overflowY: "auto",
        background: "#fff", color: "#15233b", borderRadius: 24,
        boxShadow: "0 24px 80px rgba(0,0,0,.3)", padding: "25px 22px 22px"
      }}>
        <div style={{ display: "flex", justifyContent: "center", marginBottom: 15 }}>
          <div style={{ width: 58, height: 58, borderRadius: 19, display: "grid", placeItems: "center", background: "#eaf2ff", color: "#1769e0" }}>
            <Sparkles size={29} />
          </div>
        </div>
        <div style={{ textAlign: "center" }}>
          <div style={{ color: "#1769e0", fontSize: 11, fontWeight: 800, letterSpacing: 1.7 }}>NEXUS • VERSION {update.version || "LATEST"}</div>
          <h2 id="nexus-update-title" style={{ fontSize: 23, lineHeight: 1.2, margin: "9px 0 8px", fontWeight: 850 }}>
            {update.title || "A smarter NEXUS experience is here!"}
          </h2>
          <p id="nexus-update-description" style={{ margin: 0, color: "#627089", fontSize: 13, lineHeight: 1.6 }}>
            {update.message || "SAMWEL Software Engineer ameongeza maboresho mapya ili kuboresha uzoefu wako wa kutumia NEXUS."}
          </p>
        </div>

        <div style={{ margin: "21px 0 17px", borderTop: "1px solid #edf0f5", paddingTop: 16 }}>
          <div style={{ fontSize: 12, fontWeight: 800, color: "#263650", marginBottom: 12 }}>WHAT'S NEW IN THIS UPDATE</div>
          <div style={{ display: "grid", gap: 12 }}>
            {features.map((feature, index) => {
              const Icon = featureIcons[index % featureIcons.length];
              return <div key={feature} style={{ display: "flex", alignItems: "flex-start", gap: 11 }}>
                <span style={{ width: 31, height: 31, flexShrink: 0, borderRadius: 10, display: "grid", placeItems: "center", background: "#eef5ff", color: "#1769e0" }}><Icon size={16}/></span>
                <span style={{ fontSize: 13, lineHeight: 1.5, color: "#34435b", paddingTop: 4 }}>{feature}</span>
              </div>;
            })}
          </div>
        </div>

        <div style={{ background: "#f5f8fd", borderRadius: 13, padding: "12px 13px", marginBottom: 17 }}>
          <div style={{ fontSize: 12, color: "#53627a", lineHeight: 1.55 }}>
            <b style={{ color: "#1d2c45" }}>A message from the developer</b><br/>
            Thank you for being part of NEXUS. Your experience and feedback inspire every improvement. — <b>SAMWEL</b>, Software Engineer
          </div>
        </div>

        <button type="button" onClick={agree} disabled={checking} style={{
          width: "100%", border: 0, borderRadius: 13, padding: "14px 16px",
          background: checking ? "#8aaee8" : "#1769e0", color: "#fff",
          fontSize: 14, fontWeight: 850, letterSpacing: .25,
          display: "flex", alignItems: "center", justifyContent: "center", gap: 9,
          cursor: checking ? "wait" : "pointer", boxShadow: "0 7px 17px rgba(23,105,224,.23)"
        }}>
          <CheckCircle2 size={18}/> I AGREE & CONTINUE
        </button>
        <div style={{ textAlign: "center", color: "#91a0b5", fontSize: 10, marginTop: 11 }}>
          NEXUS CAMPUS OS · BUILT TO MOVE YOU FORWARD
        </div>
      </section>
    </div>
  );
}
