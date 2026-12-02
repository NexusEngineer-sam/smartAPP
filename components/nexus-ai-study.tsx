"use client";

import { useState } from "react";
import { BookOpen, Send, Sparkles, LoaderCircle } from "lucide-react";

type Message = { role: "user" | "assistant"; content: string };

const starters = ["Nielezee topic kwa Kiswahili rahisi", "Nitengezee maswali ya kujipima", "Nisaidie kupanga ratiba ya kusoma"];

export default function NexusAIStudy() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function send(value = draft) {
    const prompt = value.trim();
    if (!prompt || busy) return;
    const next = [...messages, { role: "user" as const, content: prompt }];
    setMessages(next);
    setDraft("");
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: next.slice(-8) }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "NEXUS AI haipatikani kwa sasa.");
      setMessages([...next, { role: "assistant", content: data.reply }]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Imeshindikana kuwasiliana na AI.");
      setMessages(next);
    } finally {
      setBusy(false);
    }
  }

  return <section className="surface-card" style={{ padding: 22, maxWidth: 900, margin: "0 auto" }}>
    <div className="card-heading"><div><span className="eyebrow"><Sparkles size={13}/> NEXUS 2.1 · AI LEARNING</span><h3><BookOpen size={18}/> AI Study Assistant</h3><p>Uliza kuhusu masomo, pata maelezo, mifano na mazoezi ya kujipima.</p></div></div>
    {!messages.length && <div style={{ display: "flex", flexWrap: "wrap", gap: 8, margin: "18px 0" }}>{starters.map(s => <button key={s} type="button" className="text-action" onClick={() => void send(s)}>{s}</button>)}</div>}
    <div aria-live="polite" style={{ display: "grid", gap: 12, margin: "18px 0" }}>{messages.map((m, i) => <article key={i} style={{ justifySelf: m.role === "user" ? "end" : "start", maxWidth: "90%", padding: 14, borderRadius: 14, background: m.role === "user" ? "var(--primary, #1877f2)" : "var(--surface-muted, #f3f4f6)", color: m.role === "user" ? "#fff" : "inherit", whiteSpace: "pre-wrap" }}><b style={{ display: "block", fontSize: 12, marginBottom: 5 }}>{m.role === "user" ? "Wewe" : "NEXUS AI"}</b>{m.content}</article>)}</div>
    {error && <p className="form-error" role="alert">{error}</p>}
    <form onSubmit={e => { e.preventDefault(); void send(); }} style={{ display: "flex", gap: 8 }}>
      <input aria-label="Uliza NEXUS AI" value={draft} onChange={e => setDraft(e.target.value)} maxLength={1500} placeholder="Andika swali la masomo..." style={{ flex: 1, minWidth: 0 }} disabled={busy}/>
      <button className="primary-btn" type="submit" disabled={busy || !draft.trim()}>{busy ? <LoaderCircle size={17} className="animate-spin"/> : <Send size={17}/>} <span>{busy ? "Inajibu…" : "Tuma"}</span></button>
    </form>
    <p className="daily-checkin-note">AI inaweza kukosea. Hakiki taarifa muhimu kwa notes na vyanzo vya chuo.</p>
  </section>;
}
