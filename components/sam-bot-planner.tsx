"use client";

import { useState, type FormEvent } from "react";
import { Bot, CheckCircle2, LoaderCircle, Send, ShieldCheck } from "lucide-react";

type Proposal = {
  summary: string;
  rationale: string;
  action: "NONE" | "CREATE_STUDY_BLOCK" | "CREATE_REMINDER" | "LOG_EXPENSE" | "SEND_MESSAGE" | "PUBLISH_POST" | "CHANGE_SETTINGS";
  parameters: Record<string, unknown>;
  risk: "READ_ONLY" | "LOW" | "MEDIUM" | "HIGH";
  missingInformation: string[];
  requiresConfirmation: boolean;
  executionStatus: "PROPOSAL_ONLY" | "EXECUTED";
};

const actionLabels: Record<Proposal["action"], string> = {
  NONE: "Ushauri / taarifa",
  CREATE_STUDY_BLOCK: "Panga kipindi cha kusoma",
  CREATE_REMINDER: "Tengeneza ukumbusho",
  LOG_EXPENSE: "Rekodi matumizi",
  SEND_MESSAGE: "Tuma ujumbe",
  PUBLISH_POST: "Chapisha post",
  CHANGE_SETTINGS: "Badilisha mipangilio",
};

function getSchedulePayload(proposal: Proposal) {
  if (proposal.missingInformation.length > 0 || (proposal.action !== "CREATE_REMINDER" && proposal.action !== "CREATE_STUDY_BLOCK")) return null;
  const params = proposal.parameters || {};
  if (typeof params.title !== "string" || params.title.trim().length < 2 || typeof params.startsAt !== "string") return null;
  const startsAt = new Date(params.startsAt);
  if (!Number.isFinite(startsAt.getTime()) || startsAt.getTime() <= Date.now() || startsAt.getTime() > Date.now() + 366 * 86400000) return null;
  let endsAt: string | null = null;
  if (typeof params.endsAt === "string" && params.endsAt.trim()) {
    const end = new Date(params.endsAt);
    if (!Number.isFinite(end.getTime()) || end <= startsAt) return null;
    endsAt = end.toISOString();
  }
  const reminderMins = typeof params.reminderMins === "number" && Number.isInteger(params.reminderMins) && params.reminderMins >= 0 && params.reminderMins <= 1440 ? params.reminderMins : 15;
  return { action: proposal.action, confirmed: true as const, title: params.title.trim().slice(0, 140), startsAt: startsAt.toISOString(), endsAt, courseCode: typeof params.courseCode === "string" ? params.courseCode.slice(0, 40) : null, location: typeof params.location === "string" ? params.location.slice(0, 140) : null, reminderMins };
}

export default function SamBotPlanner() {
  const [intent, setIntent] = useState("");
  const [proposal, setProposal] = useState<Proposal | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const schedulePayload = proposal ? getSchedulePayload(proposal) : null;

  async function createProposal(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!intent.trim() || busy) return;
    setBusy(true); setError(""); setNotice(""); setProposal(null);
    try {
      const response = await fetch("/api/ai/plan", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ intent: intent.trim() }) });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Imeshindikana kutengeneza pendekezo.");
      if (!data.proposal || data.proposal.executionStatus !== "PROPOSAL_ONLY") throw new Error("Jibu halikupita uthibitisho wa usalama.");
      setProposal(data.proposal as Proposal); setNotice(data.notice || "");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Imeshindikana kuwasiliana na SAM BOT."); }
    finally { setBusy(false); }
  }

  async function confirmSchedule() {
    if (!schedulePayload || busy || proposal?.executionStatus === "EXECUTED") return;
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/ai/actions", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(schedulePayload) });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Imeshindikana kuhifadhi ratiba.");
      setProposal((current) => current ? { ...current, executionStatus: "EXECUTED" } : current);
      setNotice("Imehifadhiwa kwenye ratiba yako ya NEXUS.");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Imeshindikana kuhifadhi ratiba."); }
    finally { setBusy(false); }
  }

  return (
    <section style={{ background: "#fff", border: "1px solid #e5ebf3", borderRadius: 18, padding: 18, display: "grid", gap: 14, color: "#17243a" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 11 }}>
        <span style={{ width: 40, height: 40, borderRadius: 13, background: "#eaf2ff", color: "#1769e8", display: "grid", placeItems: "center" }}><Bot size={21}/></span>
        <div><h2 style={{ fontSize: 15, margin: 0 }}>Ongea na SAM BOT</h2><p style={{ fontSize: 11, color: "#7b899c", margin: "4px 0 0" }}>Andika agizo au swali kuhusu shughuli za NEXUS.</p></div>
      </div>
      <form onSubmit={createProposal} style={{ display: "grid", gap: 10 }}>
        <textarea value={intent} onChange={(event) => setIntent(event.target.value)} maxLength={1500} required aria-label="Andika agizo kwa SAM BOT" placeholder="Mfano: Nipangie muda wa kusoma Mathematics kesho saa 10:00…" style={{ width: "100%", minHeight: 110, resize: "vertical", border: "1px solid #dce4ef", borderRadius: 13, padding: 13, font: "inherit", fontSize: 13, lineHeight: 1.55, color: "#17243a", background: "#fbfcfe" }} />
        <div style={{ fontSize: 11, color: "#8390a2", lineHeight: 1.5 }}>SAM BOT itachambua ombi na kuonyesha pendekezo. Vitendo vinavyoruhusiwa vitaomba uthibitisho maalum; vingine vitabaki vimefungwa.</div>
        <button type="submit" disabled={!intent.trim() || busy} style={{ justifySelf: "end", border: 0, borderRadius: 11, background: "#1769e8", color: "#fff", padding: "11px 16px", fontSize: 12, fontWeight: 750, display: "inline-flex", alignItems: "center", gap: 8, opacity: !intent.trim() || busy ? .55 : 1 }}>
          {busy ? <><LoaderCircle size={15}/> Inachambua…</> : <><Send size={15}/> Tuma kwa SAM BOT</>}
        </button>
      </form>
      {error && <div role="alert" style={{ background: "#fff1f1", border: "1px solid #ffd9d9", color: "#a33131", borderRadius: 10, padding: 11, fontSize: 12 }}>{error}</div>}
      {proposal && <div aria-live="polite" style={{ border: "1px solid #dce8f8", background: "#f8fbff", borderRadius: 13, padding: 14 }}>
        <div style={{ fontSize: 10, fontWeight: 800, letterSpacing: ".09em", color: "#1769e8" }}>JIBU LA SAM BOT · PENDEKEZO</div>
        <h3 style={{ fontSize: 14, margin: "7px 0" }}>{proposal.summary}</h3>
        <p style={{ fontSize: 12, lineHeight: 1.6, color: "#617087", margin: "0 0 10px" }}>{proposal.rationale}</p>
        <div style={{ display: "grid", gap: 7, fontSize: 11, color: "#4f5f75" }}>
          <div><b>Kitendo:</b> {actionLabels[proposal.action] || "Kitendo kisichojulikana"}</div><div><b>Kiwango cha hatari:</b> {proposal.risk}</div>
          {Object.keys(proposal.parameters || {}).length > 0 && <div><b>Maelezo:</b><pre style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere", background: "#fff", border: "1px solid #e7edf5", padding: 9, borderRadius: 8, fontSize: 10 }}>{JSON.stringify(proposal.parameters, null, 2)}</pre></div>}
        </div>
        {proposal.missingInformation?.length > 0 && <div style={{ marginTop: 10, padding: 10, borderRadius: 9, background: "#fff8e9", color: "#79551a", fontSize: 11 }}><b>Taarifa zinazohitajika</b><ul>{proposal.missingInformation.map((item, index) => <li key={index}>{item}</li>)}</ul></div>}
        {proposal.executionStatus === "EXECUTED" ? <div role="status" style={{ display: "flex", gap: 8, background: "#eef8f1", color: "#27633c", padding: 10, borderRadius: 9, fontSize: 11, marginTop: 10 }}><CheckCircle2 size={16}/>{notice || "Imehifadhiwa kwenye ratiba yako ya NEXUS."}</div> : schedulePayload ? <div style={{ marginTop: 12, display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}><span style={{ fontSize: 11, color: "#52647a" }}>Thibitisha: {schedulePayload.title} — {new Date(schedulePayload.startsAt).toLocaleString()}</span><button type="button" onClick={confirmSchedule} disabled={busy} style={{ border: 0, borderRadius: 10, background: "#1769e8", color: "#fff", padding: "10px 13px", fontSize: 11, fontWeight: 750 }}>{busy ? "Inahifadhi…" : "Thibitisha na hifadhi"}</button></div> : <div style={{ display: "flex", gap: 8, background: "#eef5ff", color: "#315b91", padding: 10, borderRadius: 9, fontSize: 11, marginTop: 10 }}><ShieldCheck size={16}/>{notice || "Pendekezo pekee. Hakuna kitendo kilichotekelezwa."}</div>}
      </div>}
    </section>
  );
}
