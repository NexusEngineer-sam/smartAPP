"use client";

import { useEffect, useState } from "react";
import { useNexusUI } from "@/components/nexus-ui-provider";
import { ArrowDownLeft, ArrowUpRight, PiggyBank, Wallet } from "lucide-react";

type FinanceData = {
  income: { id: string; title: string; source: string; amount: number; receivedAt: string }[];
  expenses: { id: string; title: string; category: string; amount: number; createdAt: string }[];
  goal: { title: string; targetAmount: number; savedAmount: number; targetDate: string | null } | null;
  totalIncome: number; totalExpenses: number; balance: number;
};
const money = (n: number) => new Intl.NumberFormat("sw-TZ", { style: "currency", currency: "TZS", maximumFractionDigits: 0 }).format(n);

export default function StudentFinance() {
  const nexusUI = useNexusUI();
  const [data, setData] = useState<FinanceData | null>(null);
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [source, setSource] = useState("HESLB");
  const [goalTitle, setGoalTitle] = useState("");
  const [target, setTarget] = useState("");
  const [saved, setSaved] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function load() {
    const response = await fetch("/api/student-finance", { cache: "no-store" });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Imeshindikana kupakia taarifa za fedha.");
    setData(result);
    if (result.goal) { setGoalTitle(result.goal.title); setTarget(String(result.goal.targetAmount)); setSaved(String(result.goal.savedAmount)); }
  }
  useEffect(() => { void load().catch(e => setError(e.message)); }, []);

  async function addIncome(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setError(""); setMessage("");
    try {
      const response = await fetch("/api/student-finance", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "income", title, source, amount: Number(amount) }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Imeshindikana kuhifadhi mapato.");
      setTitle(""); setAmount(""); await load(); setMessage("Mapato yamehifadhiwa."); nexusUI.success("Mapato yamehifadhiwa kikamilifu.");
    } catch (e) { const message=e instanceof Error ? e.message : "Hitilafu."; setError(message); nexusUI.error(message); }
    finally { setBusy(false); }
  }

  async function saveGoal(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setError(""); setMessage("");
    try {
      const response = await fetch("/api/student-finance", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "goal", title: goalTitle, targetAmount: Number(target), savedAmount: Number(saved) }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Imeshindikana kuhifadhi lengo.");
      await load(); setMessage("Lengo la akiba limehifadhiwa."); nexusUI.success("Lengo la akiba limehifadhiwa.");
    } catch (e) { const message=e instanceof Error ? e.message : "Hitilafu."; setError(message); nexusUI.error(message); }
    finally { setBusy(false); }
  }

  if (!data) return <section className="surface-card"><div className="empty-state">Inapakia taarifa zako za fedha…</div></section>;
  const progress = data.goal ? Math.min(100, Math.round(data.goal.savedAmount / data.goal.targetAmount * 100)) : 0;
  return <section className="daily-intelligence">
    <div className="daily-intelligence-grid">
      <article className="surface-card daily-budget-card"><span className="eyebrow">SALIO LAKO</span><h2 style={{ margin: "10px 0" }}>{money(data.balance)}</h2><p>Mapato yote ukitoa matumizi yote yaliyorekodiwa.</p><div className="daily-weekly-footer"><span><ArrowDownLeft size={15}/> Mapato <b>{money(data.totalIncome)}</b></span><span><ArrowUpRight size={15}/> Matumizi <b>{money(data.totalExpenses)}</b></span></div></article>
      <article className="surface-card daily-entry-card"><div className="card-heading"><div><span className="eyebrow">REKODI MAPATO</span><h3><Wallet size={17}/> Fedha zilizoingia</h3></div></div>
        <form onSubmit={addIncome}><label>Chanzo / maelezo<input required maxLength={120} value={title} onChange={e=>setTitle(e.target.value)} placeholder="Mfano: Mkopo wa HESLB"/></label><div className="daily-entry-row"><label>Kiasi (TZS)<input required type="number" min="1" value={amount} onChange={e=>setAmount(e.target.value)} placeholder="500000"/></label><label>Chanzo<select value={source} onChange={e=>setSource(e.target.value)}>{["HESLB","Family","Business","Work","Other"].map(x=><option key={x}>{x}</option>)}</select></label></div><button className="primary-btn" disabled={busy}>Hifadhi mapato</button></form>
      </article>
    </div>
    <div className="daily-intelligence-grid">
      <article className="surface-card daily-entry-card"><div className="card-heading"><div><span className="eyebrow">LENGO LA AKIBA</span><h3><PiggyBank size={17}/> Jenga akiba yako</h3></div></div>
        <form onSubmit={saveGoal}><label>Unajiwekea akiba ya nini?<input required maxLength={120} value={goalTitle} onChange={e=>setGoalTitle(e.target.value)} placeholder="Mfano: Laptop / ada"/></label><div className="daily-entry-row"><label>Lengo (TZS)<input required type="number" min="1" value={target} onChange={e=>setTarget(e.target.value)} placeholder="500000"/></label><label>Ulichoweka (TZS)<input required type="number" min="0" value={saved} onChange={e=>setSaved(e.target.value)} placeholder="50000"/></label></div><button className="primary-btn" disabled={busy}>Hifadhi lengo</button></form>
        {data.goal&&<div className="daily-budget-progress"><div className="daily-budget-stats"><span>{money(data.goal.savedAmount)} umeweka</span><b>{progress}%</b></div><div className="daily-budget-track"><span style={{width:progress+"%"}}/></div><div className="daily-budget-stats"><span>Lengo: {money(data.goal.targetAmount)}</span><span>Bado: {money(Math.max(0,data.goal.targetAmount-data.goal.savedAmount))}</span></div></div>}
      </article>
      <article className="surface-card daily-today-card"><div className="card-heading"><div><span className="eyebrow">MAPATO YA KARIBUNI</span><h3>Historia ya mapato</h3></div></div>{data.income.length? <div className="transaction-list">{data.income.slice(0,8).map(x=><div className="transaction" key={x.id}><span className="transaction-icon"><ArrowDownLeft size={16}/></span><span className="transaction-name"><b>{x.title}</b><small>{x.source} · {new Date(x.receivedAt).toLocaleDateString("sw-TZ")}</small></span><strong>+{money(x.amount)}</strong></div>)}</div>:<div className="empty-state compact">Bado hujaweka mapato.</div>}</article>
    </div>
    {error&&<p className="form-error" role="alert">{error}</p>}{message&&<p className="life-success" role="status">{message}</p>}
  </section>;
}
