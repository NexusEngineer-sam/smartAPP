"use client";

import { useCallback, useEffect, useState } from "react";
import { Activity, ArrowLeft, CircleAlert, Clock3, Fingerprint, RefreshCw, ShieldCheck, ShieldX } from "lucide-react";

type NepEvent = {
  sequence: string;
  eventId: string;
  eventType: string;
  actorId: string | null;
  resourceType: string | null;
  resourceId: string | null;
  previousHash: string | null;
  eventHash: string;
  recordedAt: string;
};
type Ledger = {
  status: "VERIFIED_WINDOW" | "INTEGRITY_FAILURE";
  checkedEvents: number;
  windowSize: number;
  latestSequence: string | null;
  latestHash: string | null;
  note: string;
};
type Payload = { ledger: Ledger; events: NepEvent[]; error?: string };
type DefenseFinding = { id: string; rule: string; severity: "HIGH" | "MEDIUM"; title: string; summary: string; actor: string; count: number; windowMinutes: number; firstSeen: string; lastSeen: string; requiresHumanReview: true };
type DefensePayload = { engine: string; mode: string; generatedAt: string; lookbackHours: number; recordsAnalyzed: number; findings: DefenseFinding[]; note: string };

const panel: React.CSSProperties = { border: "1px solid #252a43", borderRadius: 15, background: "linear-gradient(145deg,#12172b,#0e1222)", padding: 18 };
const muted: React.CSSProperties = { color: "#9298b2", fontSize: 11 };

export default function EternityPage() {
  const [payload, setPayload] = useState<Payload | null>(null);
  const [defense, setDefense] = useState<DefensePayload | null>(null);
  const [defenseError, setDefenseError] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [checkedAt, setCheckedAt] = useState("");

  const load = useCallback(async () => {
    setBusy(true);
    setError("");
    try {
      const [response, defenseResponse] = await Promise.all([
        fetch("/api/eternity/events", { cache: "no-store" }),
        fetch("/api/eternity/defense", { cache: "no-store" }),
      ]);
      const data = await response.json().catch(() => ({}));
      if (response.ok) { setPayload(data); setError(""); }
      else { setPayload(null); setError(data.error || "Could not verify the NEP event ledger."); }
      const defenseData = await defenseResponse.json().catch(() => ({}));
      if (defenseResponse.ok) { setDefense(defenseData); setDefenseError(""); }
      else { setDefense(null); setDefenseError(defenseData.error || "Defense analysis is unavailable."); }
      setCheckedAt(new Date().toLocaleTimeString());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Connection error.");
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const verified = payload?.ledger.status === "VERIFIED_WINDOW";
  return (
    <main style={{ minHeight: "100vh", background: "#090b18", color: "#f3f3fb", padding: "clamp(16px,4vw,42px)", fontFamily: "DM Sans, sans-serif" }}>
      <div style={{ maxWidth: 1280, margin: "0 auto" }}>
        <a href="/" style={{ display: "inline-flex", alignItems: "center", gap: 8, color: "#a99cff", textDecoration: "none", fontSize: 11, fontWeight: 700, marginBottom: 26 }}><ArrowLeft size={15}/> BACK TO DATA CENTER</a>
        <header style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 16, flexWrap: "wrap", marginBottom: 24 }}>
          <div>
            <div style={{ color: "#a99cff", fontSize: 9, fontWeight: 800, letterSpacing: 2 }}>NEXUS ETERNITY PROTOCOL · ROOT OWNER</div>
            <h1 style={{ fontSize: "clamp(28px,5vw,42px)", letterSpacing: -1.5, margin: "10px 0 7px", fontWeight: 800 }}>Eternity Control Center</h1>
            <p style={{ ...muted, margin: 0 }}>Verifiable event history and integrity monitoring for the NEXUS core.</p>
          </div>
          <button onClick={() => void load()} disabled={busy} style={{ display: "inline-flex", alignItems: "center", gap: 8, padding: "11px 14px", borderRadius: 9, border: "1px solid #39315f", background: "#191a32", color: "#e8e4ff", fontWeight: 700, fontSize: 11, cursor: "pointer" }}><RefreshCw size={14} style={busy ? { animation: "nep-spin 1s linear infinite" } : {}}/> {busy ? "VERIFYING…" : "VERIFY NOW"}</button>
        </header>

        {error && <div role="alert" style={{ ...panel, display: "flex", gap: 10, alignItems: "center", color: "#ffb3c1", marginBottom: 16 }}><CircleAlert size={18}/><span style={{ fontSize: 12 }}>{error}</span></div>}

        <section style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(190px,1fr))", gap: 12, marginBottom: 14 }}>
          <article style={panel}>
            <div style={{ color: "#9298b2", fontSize: 9, letterSpacing: 1.2, fontWeight: 800 }}>INTEGRITY STATUS</div>
            <div style={{ display: "flex", alignItems: "center", gap: 9, marginTop: 14 }}>
              {verified ? <ShieldCheck color="#49d9ae" size={25}/> : payload ? <ShieldX color="#ff8198" size={25}/> : <Activity color="#a99cff" size={25}/>}
              <strong style={{ fontSize: 16, color: verified ? "#49d9ae" : payload ? "#ff8198" : "#c8baff" }}>{verified ? "VERIFIED WINDOW" : payload ? "INTEGRITY FAILURE" : "AWAITING CHECK"}</strong>
            </div>
            <p style={{ ...muted, marginBottom: 0 }}>Verification applies only to the returned event window.</p>
          </article>
          <article style={panel}><div style={{ ...muted, fontWeight: 800, letterSpacing: 1 }}>EVENTS CHECKED</div><strong style={{ display: "block", fontSize: 30, marginTop: 12 }}>{payload?.ledger.checkedEvents ?? "—"}</strong><p style={{ ...muted, marginBottom: 0 }}>Latest {payload?.ledger.windowSize ?? 100} event records.</p></article>
          <article style={panel}><div style={{ ...muted, fontWeight: 800, letterSpacing: 1 }}>LATEST SEQUENCE</div><strong style={{ display: "block", fontSize: 30, marginTop: 12 }}>{payload?.ledger.latestSequence ?? "—"}</strong><p style={{ ...muted, marginBottom: 0 }}>Monotonic database sequence.</p></article>
          <article style={panel}><div style={{ ...muted, fontWeight: 800, letterSpacing: 1 }}>LAST VERIFIED</div><strong style={{ display: "block", fontSize: 22, marginTop: 15 }}>{checkedAt || "—"}</strong><p style={{ ...muted, marginBottom: 0 }}>Manual refresh available at any time.</p></article>
        </section>

        <section style={{ ...panel, marginBottom: 14 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 9, marginBottom: 12 }}><CircleAlert color="#a99cff" size={18}/><strong style={{ fontSize: 14 }}>Adaptive Defense · Rule Engine</strong><span style={{ ...muted, marginLeft: "auto" }}>{defense?.recordsAnalyzed ?? 0} audit records analyzed</span></div>
          <p style={{ ...muted, marginTop: 0 }}>Explainable, read-only detection over real administrator audit records from the last 24 hours. No automatic account actions.</p>
          {defenseError ? <p role="alert" style={{ color: "#ffb3c1", fontSize: 11 }}>{defenseError}</p> : defense?.findings.length ? <div style={{ display: "grid", gap: 9 }}>{defense.findings.map(finding => <article key={finding.id} style={{ border: "1px solid " + (finding.severity === "HIGH" ? "#9d4058" : "#69582c"), background: finding.severity === "HIGH" ? "#3b1825" : "#302817", borderRadius: 10, padding: 13 }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}><b style={{ fontSize: 12 }}>{finding.title}</b><span style={{ fontSize: 9, fontWeight: 800, color: finding.severity === "HIGH" ? "#ff9eaf" : "#f0d38b" }}>{finding.severity} · REVIEW REQUIRED</span></div>
            <p style={{ color: "#c5c6d5", fontSize: 11, lineHeight: 1.6 }}>{finding.summary}</p>
            <small style={{ color: "#a3a8bf" }}>{finding.actor} · {finding.count} events / {finding.windowMinutes} min · {new Date(finding.lastSeen).toLocaleString()}</small>
          </article>)}</div> : <div style={{ padding: "20px 8px", textAlign: "center", color: "#49d9ae", fontSize: 12 }}><ShieldCheck size={22} style={{ margin: "0 auto 8px" }}/><b style={{ display: "block" }}>No rule threshold exceeded</b><span style={{ ...muted, display: "block", marginTop: 6 }}>This is not proof that the system is free of threats.</span></div>}
          <p style={{ ...muted, lineHeight: 1.7, marginBottom: 0 }}>{defense?.note || "Detection uses transparent thresholds. Findings require human review."}</p>
        </section>

        <section style={{ ...panel, marginBottom: 14 }}>
          <div style={{ display: "flex", gap: 9, alignItems: "center", marginBottom: 12 }}><Fingerprint color="#a99cff" size={18}/><strong style={{ fontSize: 13 }}>Latest chain checkpoint</strong></div>
          <code style={{ display: "block", overflowWrap: "anywhere", color: "#b9c8ff", fontSize: 11, lineHeight: 1.7 }}>{payload?.ledger.latestHash || "No NEP event has been recorded yet."}</code>
          <p style={{ ...muted, lineHeight: 1.7, marginBottom: 0 }}>{payload?.ledger.note || "This panel displays real backend verification results. It does not fabricate events or health status."}</p>
        </section>

        <section style={panel}>
          <div style={{ display: "flex", alignItems: "center", gap: 9, marginBottom: 14 }}><Clock3 color="#a99cff" size={18}/><strong style={{ fontSize: 14 }}>Verified event window</strong><span style={{ ...muted, marginLeft: "auto" }}>{payload?.events.length ?? 0} records</span></div>
          {!payload?.events.length ? <div style={{ padding: "34px 12px", textAlign: "center", color: "#9298b2" }}><Activity size={26} style={{ margin: "0 auto 10px", opacity: .6 }}/><b style={{ display: "block", fontSize: 12, color: "#d6d8e8" }}>No NEP events recorded</b><p style={{ fontSize: 11 }}>The ledger is provisioned separately. Existing AuditLog records are not silently represented as NEP events.</p></div> :
            <div style={{ overflowX: "auto" }}><table style={{ width: "100%", minWidth: 650, borderCollapse: "collapse", fontSize: 11, textAlign: "left" }}>
              <thead><tr style={{ color: "#9298b2" }}>{["SEQUENCE","EVENT","RESOURCE","EVENT HASH","RECORDED"].map(x=><th key={x} style={{ padding: "10px 8px", borderBottom: "1px solid #303651", fontSize: 9, letterSpacing: 1 }}>{x}</th>)}</tr></thead>
              <tbody>{payload.events.map(event=><tr key={event.eventId}><td style={{ padding: "12px 8px", borderBottom: "1px solid #20263d", color: "#a99cff" }}>{event.sequence}</td><td style={{ padding: "12px 8px", borderBottom: "1px solid #20263d", fontWeight: 700 }}>{event.eventType}</td><td style={{ padding: "12px 8px", borderBottom: "1px solid #20263d", color: "#c2c6da" }}>{event.resourceType ? event.resourceType + (event.resourceId ? " · " + event.resourceId : "") : "—"}</td><td style={{ padding: "12px 8px", borderBottom: "1px solid #20263d", color: "#9bb8e8", fontFamily: "monospace" }}>{event.eventHash.slice(0, 16)}…</td><td style={{ padding: "12px 8px", borderBottom: "1px solid #20263d", color: "#9298b2", whiteSpace: "nowrap" }}>{new Date(event.recordedAt).toLocaleString()}</td></tr>)}</tbody>
            </table></div>}
        </section>
        <footer style={{ ...muted, padding: "18px 2px", lineHeight: 1.7 }}>NEXUS ETERNITY PROTOCOL · EVENT FABRIC PHASE 1. Hash-chain verification detects changes within the checked window. Independent signed checkpoints are a future phase and are not yet active.</footer>
      </div>
      <style jsx>{`@keyframes nep-spin { to { transform: rotate(360deg); } }`}</style>
    </main>
  );
}
