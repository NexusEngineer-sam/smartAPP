"use client";

import { useEffect, useMemo, useState } from "react";
import { Wallet, BellRing, TrendingDown, Plus, Target, CheckCircle2 } from "lucide-react";

type Expense = { id: string; title: string; category: string; amount: number; createdAt: string };
type BudgetData = { dailyLimit: number; alertAtPercent: number } | null;
type WeeklySummary = { total: number; dailyAverage: number; days: { date: string; amount: number }[]; categories: { category: string; amount: number }[] };
const categories = ["Food", "Transport", "Study", "Shopping", "Accommodation", "Other"];
const money = (n: number) => new Intl.NumberFormat("sw-TZ", { style: "currency", currency: "TZS", maximumFractionDigits: 0 }).format(n);

export default function DailyIntelligence() {
  const [budget, setBudget] = useState<BudgetData>(null);
  const [spent, setSpent] = useState(0);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [weekly, setWeekly] = useState<WeeklySummary | null>(null);
  const [limit, setLimit] = useState("");
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState("Food");
  const [saving, setSaving] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [premiumAccess, setPremiumAccess] = useState<boolean | null>(null);

  async function load() {
    const accessResponse = await fetch("/api/budget-premium", { cache: "no-store" });
    const accessData = await accessResponse.json();
    if (!accessResponse.ok) throw new Error(accessData.error || "Imeshindikana kuthibitisha Premium.");
    setPremiumAccess(Boolean(accessData.hasAccess));
    if (!accessData.hasAccess) return;
    const response = await fetch("/api/daily-budget", { cache: "no-store" });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Imeshindikana kupakia taarifa.");
    setBudget(data.budget);
    setLimit(data.budget ? String(data.budget.dailyLimit) : "");
    setSpent(data.spentToday || 0);
    setExpenses(data.expenses || []);
    setWeekly(data.weeklySummary || null);
  }
  useEffect(() => { void load().catch(e => setError(e.message)); }, []);

  const percent = budget ? Math.round((spent / budget.dailyLimit) * 100) : 0;
  const remaining = budget ? Math.max(0, budget.dailyLimit - spent) : 0;
  const status = useMemo(() => {
    if (!budget) return "Weka bajeti ya siku ili NEXUS ikufuatilie.";
    if (spent > budget.dailyLimit) return "Umezidisha bajeti yako ya leo.";
    if (percent >= 100) return "Umefikia kikomo cha bajeti ya leo.";
    if (percent >= budget.alertAtPercent) return "Tahadhari: umetumia sehemu kubwa ya bajeti.";
    return "Unaendelea vizuri. Endelea kudhibiti matumizi.";
  }, [budget, spent, percent]);

  async function saveBudget() {
    setBusy(true); setError(""); setMessage("");
    try {
      const response = await fetch("/api/daily-budget", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ dailyLimit: Number(limit), alertAtPercent: 80 }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Imeshindikana kuhifadhi bajeti.");
      setBudget(data.budget); setMessage("Bajeti ya kila siku imehifadhiwa.");
    } catch (e) { setError(e instanceof Error ? e.message : "Hitilafu."); }
    finally { setBusy(false); }
  }
  async function addExpense(e: React.FormEvent) {
    e.preventDefault(); setSaving(true); setError(""); setMessage("");
    try {
      const response = await fetch("/api/expenses", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title, amount: Number(amount), category }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Imeshindikana kuhifadhi matumizi.");
      setTitle(""); setAmount(""); await load(); setMessage("Matumizi yamehifadhiwa kwenye kumbukumbu ya leo.");
    } catch (e) { setError(e instanceof Error ? e.message : "Hitilafu."); }
    finally { setSaving(false); }
  }

  if (premiumAccess === false) return <section className="daily-intelligence"><div className="surface-card daily-budget-card" style={{ textAlign: "center", padding: "32px 22px" }}><div className="round-icon" style={{ margin: "0 auto 14px" }}><Wallet size={22}/></div><span className="eyebrow">NEXUS PREMIUM</span><h3 style={{ margin: "10px 0" }}>Smart Budget Manager</h3><p style={{ maxWidth: 480, margin: "0 auto 18px" }}>Fuatilia matumizi yako, weka kikomo cha bajeti, pata tahadhari na uchambue ripoti za wiki. Kipengele hiki kinapatikana kwa wanachama wa NEXUS Premium pekee.</p><p className="secure-tag" style={{ display: "inline-flex" }}> <Target size={14}/> PREMIUM FEATURE</p><p style={{ marginTop: 16, fontSize: 13 }}>Wasiliana na msimamizi wa NEXUS ili kupata Premium access.</p></div></section>;
  if (premiumAccess === null) return <section className="daily-intelligence"><div className="surface-card"><div className="empty-state">Inathibitisha ruhusa ya NEXUS Premium…</div></div></section>;

  return <section className="daily-intelligence">
    <div className="surface-card daily-budget-card">
      <div className="card-heading"><div><span className="eyebrow">SMART BUDGET GUARDIAN</span><h3><Wallet size={18}/> Bajeti ya leo</h3><p>NEXUS itafuatilia matumizi yako na kukutahadharisha ukikaribia kikomo.</p></div><span className="round-icon"><Target size={18}/></span></div>
      <form className="daily-budget-form" onSubmit={e => { e.preventDefault(); void saveBudget(); }}>
        <label>Kikomo cha matumizi kwa siku (TZS)<input type="number" min="1" step="1" required value={limit} onChange={e => setLimit(e.target.value)} placeholder="Mfano 15000"/></label>
        <button className="primary-btn" type="submit" disabled={busy}>{busy ? "Inahifadhi…" : budget ? "Sasisha bajeti" : "Weka bajeti"}</button>
      </form>
      {budget && <div className="daily-budget-progress">
        <div className="daily-budget-stats"><span>Umetumia <b>{money(spent)}</b></span><span>{percent}%</span></div>
        <div className="daily-budget-track"><span style={{ width: Math.min(100, percent) + "%" }}/></div>
        <div className="daily-budget-stats"><span>Kilichobaki <b>{money(remaining)}</b></span><span>Kikomo {money(budget.dailyLimit)}</span></div>
      </div>}
      <p className={budget && percent >= budget.alertAtPercent ? "daily-budget-status warning" : "daily-budget-status"}><BellRing size={15}/>{status}</p>
    </div>

    <div className="daily-intelligence-grid">
      <section className="surface-card daily-entry-card"><div className="card-heading"><div><span className="eyebrow">DAILY SPENDING CHECK-IN</span><h3><Plus size={17}/> Leo umetumia fedha kwenye nini?</h3><p>Rekodi matumizi hata kama ni madogo ili ripoti iwe sahihi.</p></div></div>
        <form onSubmit={addExpense}>
          <label>Umetumia kwenye nini?<input required maxLength={100} value={title} onChange={e => setTitle(e.target.value)} placeholder="Mfano: Chakula cha mchana"/></label>
          <div className="daily-entry-row"><label>Kiasi (TZS)<input required type="number" min="1" step="1" value={amount} onChange={e => setAmount(e.target.value)} placeholder="5000"/></label><label>Aina<select value={category} onChange={e => setCategory(e.target.value)}>{categories.map(c => <option key={c}>{c}</option>)}</select></label></div>
          <button className="primary-btn" type="submit" disabled={saving}>{saving ? "Inahifadhi…" : "Hifadhi matumizi"}</button>
        </form>
        <p className="daily-checkin-note"><CheckCircle2 size={14}/> Kumbukumbu hizi zinahesabiwa kwenye bajeti ya leo.</p>
      </section>
      <section className="surface-card daily-today-card"><div className="card-heading"><div><span className="eyebrow">TODAY'S ACTIVITY</span><h3>Matumizi ya leo</h3><p>{expenses.length} miamala iliyorekodiwa</p></div><span className="round-icon"><TrendingDown size={18}/></span></div>
        {expenses.length ? <div className="transaction-list">{expenses.map(x => <div className="transaction" key={x.id}><span className="transaction-icon"><Wallet size={16}/></span><span className="transaction-name"><b>{x.title}</b><small>{x.category} · {new Date(x.createdAt).toLocaleTimeString("sw-TZ", { hour: "2-digit", minute: "2-digit" })}</small></span><strong>−{money(x.amount)}</strong></div>)}</div> : <div className="empty-state compact"><Wallet size={23}/><b>Bado hujaandika matumizi</b><span>Ongeza matumizi yako ya kwanza ya leo.</span></div>}
      </section>
    </div>
    {weekly && <section className="surface-card daily-weekly-card">
      <div className="card-heading"><div><span className="eyebrow">7-DAY MONEY INTELLIGENCE</span><h3>Muhtasari wa wiki</h3><p>Matumizi yako ya siku saba zilizopita, kwa saa za Tanzania.</p></div><span className="daily-weekly-total">{money(weekly.total)}</span></div>
      <div className="daily-weekly-bars" aria-label="Matumizi ya kila siku kwa siku saba">
        {weekly.days.map(day => {
          const peak = Math.max(1, ...weekly.days.map(item => item.amount));
          const height = Math.max(4, Math.round((day.amount / peak) * 100));
          return <div className="daily-weekly-bar-item" key={day.date} title={day.date + ": " + money(day.amount)}>
            <b>{day.amount ? money(day.amount) : "—"}</b><span className="daily-weekly-track"><i style={{ height: height + "%" }} /></span><small>{new Date(day.date + "T12:00:00+03:00").toLocaleDateString("sw-TZ", { weekday: "short", timeZone: "Africa/Dar_es_Salaam" })}</small>
          </div>;
        })}
      </div>
      <div className="daily-weekly-footer"><span>Wastani kwa siku <b>{money(weekly.dailyAverage)}</b></span><span>Makundi ya matumizi <b>{weekly.categories.reduce((sum, item) => sum + 1, 0)}</b></span></div>
      {weekly.categories.length > 0 && <div className="daily-weekly-categories"><b>Aina zinazoongoza</b>{weekly.categories.slice(0, 4).map(item => <div key={item.category}><span>{item.category}</span><strong>{money(item.amount)}</strong></div>)}</div>}
    </section>}
    {error && <p className="form-error" role="alert">{error}</p>}{message && <p className="life-success" role="status">{message}</p>}
  </section>;
}
