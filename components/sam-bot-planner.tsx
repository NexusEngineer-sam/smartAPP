"use client";

import { useState, type FormEvent } from "react";
import { Bot, CheckCircle2, LoaderCircle, Send, ShieldCheck, Sparkles, CalendarClock, BookOpen, Search, ArrowUpRight } from "lucide-react";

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
  NONE: "Ushauri / taarifa", CREATE_STUDY_BLOCK: "Panga kipindi cha kusoma", CREATE_REMINDER: "Tengeneza ukumbusho",
  LOG_EXPENSE: "Rekodi matumizi", SEND_MESSAGE: "Tuma ujumbe", PUBLISH_POST: "Chapisha post", CHANGE_SETTINGS: "Badilisha mipangilio",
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

const suggestions = [
  { label: "Panga ratiba yangu", prompt: "Nisaidie kupanga ratiba yangu ya kusoma wiki hii.", icon: CalendarClock },
  { label: "Nipangie kusoma", prompt: "Nipangie muda wa kusoma Mathematics kesho.", icon: BookOpen },
  { label: "Chambua taarifa zangu", prompt: "Nipe muhtasari wa taarifa zangu za NEXUS.", icon: Search },
];

export default function SamBotPlanner() {
  const [intent, setIntent] = useState("");
  const [proposal, setProposal] = useState<Proposal | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [clarification, setClarification] = useState("");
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

  async function submitClarification() {
    if (!proposal || !clarification.trim() || busy) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const completeIntent = `Ombi la awali: ${intent.trim()}\n\nMaelezo ya ziada yaliyotolewa na mtumiaji: ${clarification.trim()}\n\nTumia ombi la awali pamoja na maelezo haya. Ikiwa bado kuna taarifa muhimu hazipo, uliza wazi taarifa hizo kwenye missingInformation; usibuni.`;
      const response = await fetch("/api/ai/plan", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ intent: completeIntent }) });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Imeshindikana kuchambua maelezo yako.");
      if (!data.proposal || data.proposal.executionStatus !== "PROPOSAL_ONLY") throw new Error("Jibu halikupita uthibitisho wa usalama.");
      setProposal(data.proposal as Proposal);
      setIntent(completeIntent);
      setClarification("");
      setNotice(data.notice || "");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Imeshindikana kuchambua maelezo yako.");
    } finally { setBusy(false); }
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
    <section className="sam-bot-console">
      <style jsx global>{`
        .sam-bot-console{--bot-blue:#1769e8;--bot-ink:#17243a;display:grid;gap:18px;color:var(--bot-ink);width:100%;min-width:0}
        .bot-welcome{display:flex;align-items:flex-start;gap:13px}.bot-avatar{width:46px;height:46px;flex:0 0 46px;border-radius:15px;background:linear-gradient(145deg,#247af0,#1049b8);color:white;display:grid;place-items:center;box-shadow:0 7px 18px #1769e82b}
        .bot-welcome h2{font-size:18px;letter-spacing:-.035em;margin:1px 0 5px}.bot-welcome p{font-size:12px;color:#7a8799;line-height:1.6;margin:0;max-width:560px}
        .bot-prompt-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:9px}.bot-prompt{min-width:0;text-align:left;border:1px solid #e6edf6;background:#fff;border-radius:13px;padding:12px;display:flex;align-items:center;gap:9px;color:#42536b;cursor:pointer;transition:border-color .18s,transform .18s,box-shadow .18s}.bot-prompt:hover{border-color:#9fc3fb;box-shadow:0 5px 16px #1c4e8b0c;transform:translateY(-1px)}.bot-prompt-icon{width:31px;height:31px;flex:0 0 31px;border-radius:10px;background:#eef5ff;color:#1769e8;display:grid;place-items:center}.bot-prompt span:last-child{font-size:11px;font-weight:700;line-height:1.35}
        .bot-composer{border:1px solid #dce6f3;background:#fff;border-radius:18px;padding:13px;box-shadow:0 8px 28px #183c6d0b;transition:border-color .2s,box-shadow .2s}.bot-composer:focus-within{border-color:#8bb8f5;box-shadow:0 0 0 3px #1769e812,0 10px 30px #183c6d0d}
        .bot-composer textarea{display:block;width:100%;min-height:104px;max-height:240px;resize:vertical;border:0;outline:0;background:transparent;padding:5px 4px 12px;color:#17243a;font:inherit;font-size:14px;line-height:1.65}.bot-composer textarea::placeholder{color:#9aa6b6}
        .bot-composer-foot{display:flex;align-items:center;justify-content:space-between;gap:10px;border-top:1px solid #eff2f7;padding-top:11px}.bot-composer-hint{font-size:10px;color:#8b97a7;line-height:1.4}.bot-send{border:0;border-radius:11px;background:#1769e8;color:#fff;padding:10px 15px;display:inline-flex;align-items:center;gap:8px;font-size:11px;font-weight:800;cursor:pointer;box-shadow:0 5px 12px #1769e82a}.bot-send:disabled{opacity:.48;cursor:not-allowed;box-shadow:none}
        .bot-result{border:1px solid #dce8f8;background:linear-gradient(180deg,#f8fbff,#fff);border-radius:16px;padding:16px}.bot-result-kicker{font-size:9px;font-weight:850;letter-spacing:.12em;color:#1769e8}.bot-result h3{font-size:15px;line-height:1.45;margin:7px 0}.bot-result p{font-size:12px;line-height:1.65;color:#64748b;margin:0 0 12px}.bot-result-meta{display:flex;gap:7px;flex-wrap:wrap}.bot-result-chip{font-size:10px;font-weight:700;color:#52647b;background:#edf3fb;border-radius:8px;padding:6px 9px}.bot-result pre{white-space:pre-wrap;overflow-wrap:anywhere;background:#fff;border:1px solid #e7edf5;padding:10px;border-radius:9px;font-size:10px}
        @media(max-width:600px){.bot-prompt-grid{grid-template-columns:1fr}.bot-prompt{padding:10px}.bot-composer{padding:10px}.bot-composer textarea{min-height:92px;font-size:13px}.bot-welcome h2{font-size:16px}.bot-send{padding:10px 12px}}
      `}</style>

      <div className="bot-welcome">
        <span className="bot-avatar"><Bot size={25}/></span>
        <div><h2>Command console</h2><p>Elekeza SAM BOT kuhusu ratiba, taarifa na shughuli za NEXUS. Andika kwa Kiswahili au English.</p></div>
      </div>

      {!proposal && <div className="bot-prompt-grid" aria-label="Mifano ya maagizo">
        {suggestions.map(({label,prompt,icon:Icon})=><button className="bot-prompt" type="button" key={label} onClick={()=>setIntent(prompt)}><span className="bot-prompt-icon"><Icon size={16}/></span><span>{label}</span><ArrowUpRight size={14}/></button>)}
      </div>}

      <form onSubmit={createProposal} className="bot-composer">
        <textarea value={intent} onChange={(event)=>setIntent(event.target.value)} maxLength={1500} required aria-label="Andika agizo kwa SAM BOT" placeholder="Niambie unataka nifanye nini ndani ya NEXUS…"/>
        <div className="bot-composer-foot">
          <span className="bot-composer-hint"><ShieldCheck size={13} style={{display:"inline",verticalAlign:"-2px",marginRight:5}}/>Vitendo nyeti huhitaji uthibitisho wako. <span>{intent.length}/1500</span></span>
          <button className="bot-send" type="submit" disabled={!intent.trim()||busy}>{busy?<><LoaderCircle size={15} className="animate-spin"/> Inachambua</>:<>Tuma agizo <Send size={14}/></>}</button>
        </div>
      </form>

      {error && <div role="alert" style={{background:"#fff1f1",border:"1px solid #ffd9d9",color:"#a33131",borderRadius:11,padding:12,fontSize:12}}>{error}</div>}
      {proposal && <div className="bot-result" aria-live="polite">
        <div className="bot-result-kicker">SAM BOT · UCHAMBUZI WA OMBI</div>
        <h3>{proposal.summary}</h3><p>{proposal.rationale}</p>
        <div className="bot-result-meta"><span className="bot-result-chip">{actionLabels[proposal.action]||"Kitendo"}</span><span className="bot-result-chip">Hatari: {proposal.risk}</span><span className="bot-result-chip">Pendekezo · halijatekelezwa</span></div>
        {Object.keys(proposal.parameters||{}).length>0&&<div style={{marginTop:12,fontSize:11,color:"#52647a"}}><b>Maelezo ya ombi</b><pre>{JSON.stringify(proposal.parameters,null,2)}</pre></div>}
        {proposal.missingInformation?.length>0&&<div style={{marginTop:10,padding:11,borderRadius:10,background:"#fff8e9",color:"#79551a",fontSize:11}}><b>Taarifa zinazohitajika</b><ul>{proposal.missingInformation.map((item,index)=><li key={index}>{item}</li>)}</ul><p style={{margin:"8px 0 0",fontSize:11}}>Jaza maelezo yanayokosekana hapa chini. SAM BOT haitahifadhi chochote mpaka taarifa muhimu zikamilike na uthibitishe.</p><textarea value={clarification} onChange={(event)=>setClarification(event.target.value)} maxLength={1200} placeholder="Mfano: Saa 7 mchana (13:00), kesho, mara moja tu, jina la alarm: Kuamka…" aria-label="Maelezo yanayokosekana" style={{display:"block",width:"100%",minHeight:76,marginTop:9,padding:10,border:"1px solid #e7d7b5",borderRadius:9,background:"#fff",color:"#17243a",font:"inherit",fontSize:12}}/><button type="button" className="bot-send" style={{marginTop:9}} onClick={submitClarification} disabled={!clarification.trim()||busy}>{busy?"Inachambua…":"Tuma maelezo yaliyokamilika"}</button></div>}
        {proposal.executionStatus==="EXECUTED"?<div role="status" style={{display:"flex",gap:8,background:"#eef8f1",color:"#27633c",padding:11,borderRadius:9,fontSize:11,marginTop:12}}><CheckCircle2 size={16}/>{notice||"Imehifadhiwa kwenye ratiba yako ya NEXUS."}</div>:schedulePayload?<div style={{marginTop:13,display:"flex",alignItems:"center",gap:12,flexWrap:"wrap"}}><span style={{fontSize:11,color:"#52647a"}}>Thibitisha: {schedulePayload.title} — {new Date(schedulePayload.startsAt).toLocaleString()}</span><button type="button" className="bot-send" onClick={confirmSchedule} disabled={busy}>{busy?"Inahifadhi…":"Thibitisha na hifadhi"}</button></div>:<div style={{display:"flex",gap:8,background:"#eef5ff",color:"#315b91",padding:11,borderRadius:9,fontSize:11,marginTop:12}}><ShieldCheck size={16}/>{notice||"Pendekezo pekee. Hakuna kitendo kilichotekelezwa."}</div>}
        <button type="button" onClick={()=>{setProposal(null);setIntent("");setError("");setNotice("");setClarification("");}} style={{marginTop:14,border:0,background:"transparent",color:"#1769e8",fontSize:11,fontWeight:750,cursor:"pointer",padding:0}}>Anza ombi jipya</button>
      </div>}
    </section>
  );
}
