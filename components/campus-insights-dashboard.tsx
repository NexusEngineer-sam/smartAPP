"use client";

import { useMemo, type CSSProperties, type ReactNode } from "react";
import {
  Activity, ArrowUpRight, Bell, BookOpen, CalendarDays, Globe2,
  ShieldCheck, Users, Wallet, Clock3, TrendingUp
} from "lucide-react";

type Expense = { id: string; title: string; category: string; amount: number; createdAt: string };
type Notice = { id: string; title: string; body: string; createdAt: string };
type ClassEvent = { id: string; title: string; courseCode: string | null; location: string | null; startsAt: string; endsAt: string; reminderMins: number };

type Props = {
  userName: string;
  expenses: Expense[];
  notices: Notice[];
  classes: ClassEvent[];
  loading?: boolean;
  onNavigate: (section: string) => void;
};

const money = (n: number) => new Intl.NumberFormat("en-TZ", {
  style: "currency", currency: "TZS", maximumFractionDigits: 0
}).format(n);

const panel: CSSProperties = {
  background: "var(--surface, #fff)",
  border: "1px solid var(--border, #e8ebf1)",
  borderRadius: 18,
  padding: 18,
  minWidth: 0
};

const muted: React.CSSProperties = { color: "var(--muted, #778196)", fontSize: 12 };

export default function CampusInsightsDashboard({
  userName, expenses, notices, classes, loading = false, onNavigate
}: Props) {
  const now = new Date();
  const insights = useMemo(() => {
    const dayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const weekStart = dayStart - 6 * 86400000;
    const todaySpend = expenses.filter(x => new Date(x.createdAt).getTime() >= dayStart)
      .reduce((sum, x) => sum + x.amount, 0);
    const weekSpend = expenses.filter(x => new Date(x.createdAt).getTime() >= weekStart)
      .reduce((sum, x) => sum + x.amount, 0);
    const upcoming = classes.filter(x => new Date(x.startsAt).getTime() >= now.getTime())
      .sort((a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime());
    const todayClasses = classes.filter(x => {
      const d = new Date(x.startsAt);
      return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate();
    });
    return { todaySpend, weekSpend, upcoming, todayClasses };
  }, [expenses, classes]);

  const nextClass = insights.upcoming[0];
  const tile = (icon: ReactNode, label: string, value: React.ReactNode, detail: string, action: string, tint: string) => (
    <button type="button" onClick={() => onNavigate(action)} style={{
      ...panel, textAlign: "left", cursor: "pointer", color: "inherit",
      display: "flex", flexDirection: "column", gap: 9, minHeight: 142
    }}>
      <span style={{ width: 36, height: 36, borderRadius: 11, display: "grid", placeItems: "center", background: tint }}>{icon}</span>
      <span style={muted}>{label}</span>
      <strong style={{ fontSize: 22, letterSpacing: "-.6px", lineHeight: 1.15 }}>{value}</strong>
      <span style={{ ...muted, display: "flex", alignItems: "center", gap: 5 }}>{detail}<ArrowUpRight size={13}/></span>
    </button>
  );

  return (
    <section aria-label="NEXUS campus intelligence" style={{ display: "grid", gap: 14, marginBottom: 22 }}>
      <div style={{ ...panel, display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
        <div>
          <span style={{ ...muted, fontWeight: 800, letterSpacing: 1.1 }}>NEXUS INTELLIGENCE · PERSONAL COMMAND</span>
          <h2 style={{ margin: "7px 0 3px", fontSize: 20 }}>Your campus at a glance</h2>
          <p style={{ ...muted, margin: 0 }}>A live snapshot of your academic, financial and campus activity, {userName.split(" ")[0]}.</p>
        </div>
        <span style={{ display: "inline-flex", alignItems: "center", gap: 6, borderRadius: 999, padding: "7px 10px", background: "rgba(22,164,119,.10)", color: "#13845f", fontSize: 11, fontWeight: 800 }}>
          <Activity size={13}/> PERSONAL OVERVIEW
        </span>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 205px), 1fr))", gap: 12 }}>
        {tile(<BookOpen size={19} color="#3987ef"/>, "ACADEMIC DASHBOARD",
          loading ? "—" : insights.todayClasses.length,
          nextClass ? "Next: " + nextClass.title : "Today's scheduled classes",
          "study", "rgba(57,135,239,.11)")}
        {tile(<Wallet size={19} color="#16a477"/>, "FINANCIAL DASHBOARD",
          loading ? "—" : money(insights.todaySpend),
          money(insights.weekSpend) + " spent in 7 days",
          "finance", "rgba(22,164,119,.11)")}
        {tile(<Bell size={19} color="#d69a38"/>, "CAMPUS UPDATES",
          loading ? "—" : notices.length,
          "Official announcements available",
          "updates", "rgba(214,154,56,.13)")}
        {tile(<CalendarDays size={19} color="#9468db"/>, "UPCOMING SCHEDULE",
          loading ? "—" : insights.upcoming.length,
          nextClass ? new Date(nextClass.startsAt).toLocaleString("en-TZ", { weekday: "short", hour: "2-digit", minute: "2-digit" }) : "No upcoming sessions",
          "study", "rgba(148,104,219,.12)")}
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 260px), 1fr))", gap: 12 }}>
        <article style={panel}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
            <div><span style={muted}>ACADEMIC INTELLIGENCE</span><h3 style={{ margin: "5px 0 0", fontSize: 16 }}>Next class</h3></div>
            <BookOpen size={19} color="#3987ef"/>
          </div>
          {nextClass ? <>
            <strong style={{ display: "block", marginTop: 15, fontSize: 16 }}>{nextClass.title}</strong>
            <p style={{ ...muted, margin: "5px 0" }}>{nextClass.courseCode || "Class session"} · {nextClass.location || "Venue not set"}</p>
            <p style={{ ...muted, display: "flex", alignItems: "center", gap: 6 }}><Clock3 size={13}/>{new Date(nextClass.startsAt).toLocaleString("en-TZ", { weekday: "long", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</p>
          </> : <p style={muted}>No upcoming class is currently assigned to your timetable.</p>}
          <button type="button" onClick={() => onNavigate("study")} style={{ border: 0, background: "transparent", padding: 0, color: "#2878db", fontWeight: 800, fontSize: 12, cursor: "pointer" }}>Open Study Zone <ArrowUpRight size={13}/></button>
        </article>

        <article style={panel}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
            <div><span style={muted}>CAMPUS SERVICE SHORTCUTS</span><h3 style={{ margin: "5px 0 0", fontSize: 16 }}>Your spaces</h3></div>
            <Globe2 size={19} color="#16a477"/>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginTop: 14 }}>
            {[
              { label: "Community", section: "social", icon: <Users size={15}/> },
              { label: "Global network", section: "global", icon: <Globe2 size={15}/> },
              { label: "Student life", section: "life", icon: <TrendingUp size={15}/> },
              { label: "System insights", section: "analytics", icon: <ShieldCheck size={15}/> }
            ].map(item => <button key={item.section} type="button" onClick={() => onNavigate(item.section)} style={{
              display: "flex", alignItems: "center", gap: 7, padding: "10px 9px",
              border: "1px solid var(--border, #e8ebf1)", borderRadius: 10,
              background: "transparent", color: "inherit", fontSize: 12, fontWeight: 700, cursor: "pointer"
            }}>{item.icon}{item.label}</button>)}
          </div>
        </article>
      </div>
    </section>
  );
}
