"use client";

import { useState, type FormEvent } from "react";
import { ClipboardList, LoaderCircle, X } from "lucide-react";

type Proposal = {
  summary: string;
  rationale: string;
  action: "NONE" | "CREATE_STUDY_BLOCK" | "CREATE_REMINDER" | "LOG_EXPENSE" | "SEND_MESSAGE" | "PUBLISH_POST";
  parameters: Record<string, unknown>;
  risk: "READ_ONLY" | "LOW" | "MEDIUM" | "HIGH";
  missingInformation: string[];
  requiresConfirmation: boolean;
  executionStatus: "PROPOSAL_ONLY" | "EXECUTED";
};

const actionLabels: Record<Proposal["action"], string> = {
  NONE: "Hakuna kitendo kinachohitajika",
  CREATE_STUDY_BLOCK: "Panga kipindi cha kusoma",
  CREATE_REMINDER: "Tengeneza ukumbusho",
  LOG_EXPENSE: "Rekodi matumizi",
  SEND_MESSAGE: "Tuma ujumbe",
  PUBLISH_POST: "Chapisha post",
};


function getSchedulePayload(proposal: Proposal) {
  if (proposal.missingInformation.length > 0 ||
      (proposal.action !== "CREATE_REMINDER" && proposal.action !== "CREATE_STUDY_BLOCK")) return null;
  const params = proposal.parameters || {};
  if (typeof params.title !== "string" || params.title.trim().length < 2) return null;
  if (typeof params.startsAt !== "string") return null;
  const startsAt = new Date(params.startsAt);
  if (!Number.isFinite(startsAt.getTime()) || startsAt.getTime() <= Date.now() ||
      startsAt.getTime() > Date.now() + 366 * 86400000) return null;
  let endsAt: string | null = null;
  if (typeof params.endsAt === "string" && params.endsAt.trim()) {
    const end = new Date(params.endsAt);
    if (!Number.isFinite(end.getTime()) || end <= startsAt) return null;
    endsAt = end.toISOString();
  }
  const reminderMins = typeof params.reminderMins === "number" &&
    Number.isInteger(params.reminderMins) && params.reminderMins >= 0 && params.reminderMins <= 1440
      ? params.reminderMins : 15;
  return {
    action: proposal.action,
    confirmed: true as const,
    title: params.title.trim().slice(0, 140),
    startsAt: startsAt.toISOString(),
    endsAt,
    courseCode: typeof params.courseCode === "string" ? params.courseCode.slice(0, 40) : null,
    location: typeof params.location === "string" ? params.location.slice(0, 140) : null,
    reminderMins,
  };
}

export default function SamBotPlanner() {
  const [open, setOpen] = useState(false);
  const [intent, setIntent] = useState("");
  const [proposal, setProposal] = useState<Proposal | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const schedulePayload = proposal ? getSchedulePayload(proposal) : null;

  async function createProposal(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!intent.trim() || busy) return;
    setBusy(true);
    setError("");
    setProposal(null);
    try {
      const response = await fetch("/api/ai/plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ intent: intent.trim() }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Imeshindikana kutengeneza pendekezo.");
      if (!data.proposal || data.proposal.executionStatus !== "PROPOSAL_ONLY") {
        throw new Error("Jibu halikupita uthibitisho wa usalama.");
      }
      setProposal(data.proposal as Proposal);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Imeshindikana kuwasiliana na SAM BOT.");
    } finally {
      setBusy(false);
    }
  }

  async function confirmSchedule() {
    if (!schedulePayload || busy || proposal?.executionStatus === "EXECUTED") return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/ai/actions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(schedulePayload),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Imeshindikana kuhifadhi ratiba.");
      setProposal((current) => current ? { ...current, executionStatus: "EXECUTED" } : current);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Imeshindikana kuhifadhi ratiba.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button type="button" className="sam-icon-btn" title="SAM BOT Action Planner" aria-label="SAM BOT Action Planner" onClick={() => { setOpen(true); setError(""); }}>
        <ClipboardList size={16} />
      </button>
      {open && <div className="sam-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) setOpen(false); }}>
        <div className="sam-modal" role="dialog" aria-modal="true" aria-labelledby="sam-planner-title" style={{ maxHeight: "85%", overflowY: "auto" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
            <div><h3 id="sam-planner-title">SAM BOT Action Planner</h3><p style={{ margin: "4px 0 0" }}>Eleza unachotaka kufanya. SAM BOT itatengeneza mpango wa kukagua kabla ya hatua yoyote.</p></div>
            <button type="button" className="sam-icon-btn" onClick={() => setOpen(false)} disabled={busy} aria-label="Close planner"><X size={16}/></button>
          </div>
          <form onSubmit={createProposal}>
            <textarea value={intent} onChange={(event) => setIntent(event.target.value)} maxLength={1500} required placeholder="Mfano: Nikumbushe kesho saa 10:00 kusoma Mathematics…" />
            <div className="sam-modal-actions"><button type="submit" className="sam-primary" disabled={!intent.trim() || busy}>{busy ? <><LoaderCircle size={13} style={{ verticalAlign: "middle", marginRight: 6 }} />Inatengeneza…</> : "Tengeneza mpango"}</button></div>
          </form>
          {error && <div className="sam-error" role="alert" style={{ marginTop: 10 }}>{error}</div>}
          {proposal && <div style={{ marginTop: 14, border: "1px solid #e5ebf3", borderRadius: 12, padding: 13 }}>
            <div style={{ fontSize: 10, fontWeight: 800, color: "#1769e8", letterSpacing: ".08em" }}>PENDEKEZO LA SAM BOT</div>
            <h4 style={{ margin: "7px 0", fontSize: 15 }}>{proposal.summary}</h4>
            <p style={{ margin: "0 0 10px", fontSize: 12, lineHeight: 1.6, color: "#66758a" }}>{proposal.rationale}</p>
            <div style={{ display: "grid", gap: 7, fontSize: 11 }}>
              <div><b>Kitendo:</b> {actionLabels[proposal.action] || "Kitendo kisichojulikana"}</div>
              <div><b>Kiwango cha hatari:</b> {proposal.risk}</div>
              {Object.keys(proposal.parameters || {}).length > 0 && <div><b>Maelezo yaliyopendekezwa:</b><pre style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere", background: "#f6f8fb", padding: 9, borderRadius: 8, fontSize: 10 }}>{JSON.stringify(proposal.parameters, null, 2)}</pre></div>}
            </div>
            {proposal.missingInformation?.length > 0 && <div style={{ marginTop: 10, padding: 10, borderRadius: 9, background: "#fff8e9", color: "#79551a", fontSize: 11 }}><b>Taarifa zinazohitajika</b><ul style={{ margin: "6px 0 0", paddingLeft: 18 }}>{proposal.missingInformation.map((item, index) => <li key={index}>{item}</li>)}</ul></div>}
            {proposal.executionStatus === "EXECUTED" ? (
              <div className="sam-status-note" role="status">Imehifadhiwa kwenye ratiba yako ya NEXUS. SAM BOT haikufanya kitendo kingine.</div>
            ) : schedulePayload ? (
              <div style={{ marginTop: 12 }}>
                <p style={{ fontSize: 11, color: "#52647a" }}>Thibitisha: {schedulePayload.title} — {new Date(schedulePayload.startsAt).toLocaleString()}</p>
                <button type="button" className="sam-primary" onClick={confirmSchedule} disabled={busy}>
                  {busy ? "Inahifadhi…" : "Thibitisha na hifadhi kwenye ratiba"}
                </button>
              </div>
            ) : (
              <div className="sam-status-note" role="status">Pendekezo pekee. Hakuna kilichohifadhiwa. Hakikisha tarehe, muda na taarifa zinazokosekana kabla ya kuendelea.</div>
            )}
          </div>}
        </div>
      </div>}
    </>
  );
}
