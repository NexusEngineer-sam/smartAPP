"use client";

import { useCallback, useEffect, useState } from "react";
import SamBotPlanner from "./sam-bot-planner";
import { Activity, Bot, CalendarClock, CheckCircle2, CircleAlert, Command, Database, RefreshCw, ShieldCheck, Wallet, Workflow } from "lucide-react";

type Profile = { name?: string; university?: string | null; faculty?: string | null; course?: string | null; role?: string };
type ScheduleEvent = { title: string; courseCode: string | null; location: string | null; startsAt: string; endsAt: string };
type ExpenseSummary = { totalRecordedTzs: number; recordCount: number };
type Tab = "overview" | "console" | "operations";

export default function SamBotControlCenter() {
  const [tab, setTab] = useState<Tab>("overview");
  const [profile, setProfile] = useState<Profile | null>(null);
  const [schedule, setSchedule] = useState<ScheduleEvent[]>([]);
  const [expenses, setExpenses] = useState<ExpenseSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshError, setRefreshError] = useState("");

  const refresh = useCallback(async () => {
    setLoading(true);
    setRefreshError("");
    try {
      const [p, s, e] = await Promise.all([
        fetch("/api/ai/tools", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ capability: "READ_MY_PROFILE" }), cache: "no-store" }),
        fetch("/api/ai/tools", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ capability: "READ_MY_SCHEDULE" }), cache: "no-store" }),
        fetch("/api/ai/tools", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ capability: "READ_MY_EXPENSE_SUMMARY" }), cache: "no-store" }),
      ]);
      if ([p, s, e].some((r) => r.status === 401)) throw new Error("Session imeisha. Ingia tena ili SAM BOT iweze kusoma taarifa zako.");
      if (!p.ok || !s.ok || !e.ok) throw new Error("Baadhi ya taarifa hazikupatikana. Hakikisha huduma za NEXUS zinapatikana kisha jaribu tena.");
      const [pd, sd, ed] = await Promise.all([p.json(), s.json(), e.json()]);
      setProfile(pd.data || null);
      setSchedule(Array.isArray(sd.data?.events) ? sd.data.events : []);
      setExpenses(ed.data || null);
    } catch (error) {
      setRefreshError(error instanceof Error ? error.message : "Imeshindikana kusasisha taarifa.");
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  const money = (value: number) => new Intl.NumberFormat("en-TZ", { style: "currency", currency: "TZS", maximumFractionDigits: 0 }).format(value);
  const date = (value: string) => new Intl.DateTimeFormat("en-TZ", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(value));

  return (
    <main className="sam-control">
      <style jsx global>{`
        .sam-control{--sc-blue:#1769e8;--sc-ink:#17243a;--sc-muted:#748198;color:var(--sc-ink);width:100%;display:grid;gap:18px}
        .sam-control-hero{position:relative;overflow:hidden;border-radius:22px;padding:26px;background:linear-gradient(125deg,#101e38 0%,#173b70 58%,#1769e8 100%);color:#fff;display:flex;align-items:center;justify-content:space-between;gap:20px;min-height:170px}
        .sam-control-hero:after{content:"";position:absolute;width:240px;height:240px;border:1px solid #ffffff24;border-radius:50%;right:8%;top:-120px;box-shadow:0 0 0 28px #ffffff09,0 0 0 58px #ffffff08}
        .sam-control-hero-copy{position:relative;z-index:1;max-width:650px}.sam-control-kicker{font-size:10px;letter-spacing:.18em;font-weight:800;color:#a9ccff}.sam-control-hero h1{font-size:clamp(25px,4vw,38px);letter-spacing:-.045em;margin:9px 0 7px;color:#fff}.sam-control-hero p{font-size:13px;line-height:1.6;color:#d8e7ff;margin:0;max-width:570px}
        .sam-control-orb{position:relative;z-index:1;width:88px;height:88px;flex:0 0 88px;border-radius:26px;background:linear-gradient(145deg,#65b5ff,#2462df);display:grid;place-items:center;box-shadow:inset 0 1px #ffffff70,0 15px 35px #07152e55}
        .sam-control-tabs{display:flex;gap:7px;overflow:auto;padding:4px;border:1px solid #e8edf4;background:#f8fafc;border-radius:14px}
        .sam-control-tabs button{border:0;background:transparent;color:#68768a;padding:11px 15px;border-radius:10px;font-size:12px;font-weight:750;white-space:nowrap;display:flex;align-items:center;gap:8px;cursor:pointer}
        .sam-control-tabs button[aria-selected=true]{background:#fff;color:#155bd0;box-shadow:0 2px 9px #17243a12}
        .sam-control-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}
        .sam-control-card{background:#fff;border:1px solid #e8edf4;border-radius:16px;padding:17px;min-width:0}
        .sam-control-card-head{display:flex;align-items:center;justify-content:space-between;gap:10px;color:#718096;font-size:11px;font-weight:750}
        .sam-control-icon{width:34px;height:34px;display:grid;place-items:center;border-radius:11px;background:#edf4ff;color:#1769e8}
        .sam-control-value{display:block;font-size:25px;letter-spacing:-.04em;font-weight:850;margin-top:13px;color:#17243a;overflow-wrap:anywhere}
        .sam-control-sub{font-size:11px;color:#8994a5;margin-top:4px}
        .sam-control-section{background:#fff;border:1px solid #e8edf4;border-radius:17px;padding:18px}
        .sam-control-section h2{font-size:15px;margin:0 0 4px;letter-spacing:-.02em}.sam-control-section>p{font-size:12px;color:#8290a2;margin:0 0 15px}
        .sam-control-event{display:flex;gap:12px;align-items:flex-start;padding:12px 0;border-top:1px solid #eff2f6}.sam-control-event:first-of-type{border-top:0}
        .sam-control-event-mark{width:32px;height:32px;flex:0 0 32px;border-radius:10px;background:#eff5ff;color:#1769e8;display:grid;place-items:center}
        .sam-control-event b{font-size:12px;display:block}.sam-control-event small{font-size:11px;color:#8290a2;display:block;margin-top:4px}
        .sam-control-note{display:flex;align-items:flex-start;gap:10px;background:#f5f8fc;border:1px solid #e8edf4;border-radius:13px;padding:13px;font-size:12px;line-height:1.55;color:#5f6e82}
        .sam-control-action{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:14px 0;border-top:1px solid #edf1f5}.sam-control-action:first-of-type{border-top:0}
        .sam-control-action b{font-size:12px;display:block}.sam-control-action small{font-size:11px;color:#8390a1;display:block;margin-top:3px}
        .sam-control-primary{border:0;border-radius:10px;background:#1769e8;color:white;padding:10px 13px;font-size:11px;font-weight:750;display:inline-flex;align-items:center;gap:7px;cursor:pointer}
        .sam-control-muted{font-size:12px;color:#8793a4;padding:20px 4px}
        @media(max-width:760px){.sam-control-hero{padding:21px;min-height:150px}.sam-control-orb{width:62px;height:62px;flex-basis:62px;border-radius:19px}.sam-control-grid{grid-template-columns:1fr 1fr}.sam-control-card{padding:13px}.sam-control-value{font-size:21px}}
        @media(max-width:430px){.sam-control-grid{grid-template-columns:1fr 1fr}.sam-control-hero-orb{display:none}}
      `}</style>
      <header className="sam-control-hero">
        <div className="sam-control-hero-copy">
          <div className="sam-control-kicker">NEXUS INTELLIGENCE SYSTEM · SAM BOT</div>
          <h1>Operating Intelligence</h1>
          <p>Akili ya uendeshaji wa NEXUS: inachambua taarifa zako zilizoidhinishwa, inakusaidia kupanga kazi na kusimamia hatua unazoidhinisha.</p>
        </div>
        <div className="sam-control-orb"><Bot size={43}/></div>
      </header>

      <nav className="sam-control-tabs" aria-label="SAM BOT workspaces">
        <button type="button" aria-selected={tab === "overview"} onClick={() => setTab("overview")}><Activity size={16}/> Command overview</button>
        <button type="button" aria-selected={tab === "console"} onClick={() => setTab("console")}><Bot size={16}/> Command console</button>
        <button type="button" aria-selected={tab === "operations"} onClick={() => setTab("operations")}><Workflow size={16}/> Operations</button>
      </nav>

      {tab === "overview" && <>
        <section className="sam-control-grid">
          <article className="sam-control-card"><div className="sam-control-card-head"><span>ACCOUNT CONTEXT</span><span className="sam-control-icon"><ShieldCheck size={17}/></span></div><strong className="sam-control-value">{loading ? "…" : profile?.name || "Unavailable"}</strong><div className="sam-control-sub">{profile?.course || "Authenticated NEXUS account"}</div></article>
          <article className="sam-control-card"><div className="sam-control-card-head"><span>UPCOMING SESSIONS</span><span className="sam-control-icon"><CalendarClock size={17}/></span></div><strong className="sam-control-value">{loading ? "…" : schedule.length}</strong><div className="sam-control-sub">Your next timetable entries</div></article>
          <article className="sam-control-card"><div className="sam-control-card-head"><span>RECORDED EXPENSES</span><span className="sam-control-icon"><Wallet size={17}/></span></div><strong className="sam-control-value">{loading ? "…" : expenses ? money(expenses.totalRecordedTzs) : "—"}</strong><div className="sam-control-sub">{expenses?.recordCount ?? 0} personal records</div></article>
        </section>
        <section className="sam-control-section">
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:12,marginBottom:12}}><div><h2>Personal intelligence snapshot</h2><p style={{margin:0}}>Live read from your authenticated NEXUS account.</p></div><button type="button" className="sam-control-primary" onClick={() => void refresh()} disabled={loading}><RefreshCw size={14}/> Refresh</button></div>
          {refreshError && <div className="sam-control-note" role="alert"><CircleAlert size={17}/>{refreshError}</div>}
          {!loading && !refreshError && <div className="sam-control-note"><CheckCircle2 size={17}/> Account-scoped data loaded. SAM BOT only reads the signed-in user's permitted profile, timetable and expense summary.</div>}
          <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(190px,1fr))",gap:14,marginTop:15}}>
            <div><div className="sam-control-card-head">UNIVERSITY</div><b style={{fontSize:13}}>{profile?.university || "Not provided"}</b></div>
            <div><div className="sam-control-card-head">FACULTY</div><b style={{fontSize:13}}>{profile?.faculty || "Not provided"}</b></div>
            <div><div className="sam-control-card-head">ACCOUNT ROLE</div><b style={{fontSize:13}}>{profile?.role || "—"}</b></div>
          </div>
        </section>
        <section className="sam-control-section">
          <h2>Next on your timetable</h2><p>Upcoming sessions retrieved from your personal NEXUS schedule.</p>
          {loading ? <div className="sam-control-muted">Loading schedule…</div> : schedule.length ? schedule.slice(0,5).map((event)=><article className="sam-control-event" key={event.title+event.startsAt}><span className="sam-control-event-mark"><CalendarClock size={16}/></span><div><b>{event.title}</b><small>{event.courseCode || "Academic session"} · {event.location || "Venue not set"} · {date(event.startsAt)}</small></div></article>) : <div className="sam-control-muted">Hakuna vipindi vijavyo vilivyorudishwa kwenye ratiba yako.</div>}
        </section>
      </>}

      {tab === "console" && <SamBotPlanner />}

      {tab === "operations" && <section className="sam-control-section">
        <h2>Action & workflow center</h2><p>Chagua kazi. SAM BOT itapendekeza hatua na itaomba uthibitisho kabla ya mabadiliko.</p>
        <div className="sam-control-action"><div><b>Study session planner</b><small>Tengeneza mpango wa kusoma na ratiba ya vipindi.</small></div><span className="sam-control-icon"><CalendarClock size={17}/></span></div>
        <div className="sam-control-action"><div><b>Safe action policy</b><small>Reminder na study block pekee ndizo write actions zilizoidhinishwa kwa sasa. Kutuma ujumbe, kuchapisha post, kurekodi matumizi na kubadilisha mipangilio vimezimwa kwenye seva.</small></div><span className="sam-control-icon"><ShieldCheck size={17}/></span></div>
        <div className="sam-control-note"><Database size={17}/> Ujumbe, post, matumizi na mipangilio: vimefungwa kwa sasa. Mfumo utahitaji ruhusa ya capability husika, kuonyesha muhtasari kamili wa kitendo, na uthibitisho wa wazi kabla ya utekelezaji. Kubonyeza kutuma ombi kwa SAM BOT hakuhesabiki kama uthibitisho.</div>
      </section>}

      <footer className="sam-control-muted">SAM BOT · NEXUS OPERATING INTELLIGENCE · Actions require explicit confirmation.</footer>
    </main>
  );
}
