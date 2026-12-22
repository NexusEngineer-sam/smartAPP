"use client";

import { useState } from "react";
import { BookOpen, Send, Sparkles, LoaderCircle, Bot, UserRound } from "lucide-react";

type Message = { role: "user" | "assistant"; content: string };

const starters = [
  "Nielezee topic kwa Kiswahili rahisi",
  "Nitengezee maswali ya kujipima",
  "Nisaidie kupanga ratiba ya kusoma",
];

export default function NexusAIStudy() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function send(value = draft) {
    const prompt = value.trim();
    if (!prompt || busy) return;
    const next: Message[] = [...messages, { role: "user", content: prompt }];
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
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "SAM AI haipatikani kwa sasa.");
      if (typeof data.reply !== "string" || !data.reply.trim()) throw new Error("SAM AI haijarudisha jibu. Jaribu tena.");
      setMessages([...next, { role: "assistant", content: data.reply.trim() }]);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Imeshindikana kuwasiliana na SAM AI.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="surface-card" aria-labelledby="sam-ai-heading" style={{ padding: 22, maxWidth: 920, margin: "0 auto" }}>
      <div className="card-heading">
        <div>
          <span className="eyebrow"><Sparkles size={13} /> NEXUS · INTELLIGENT STUDY</span>
          <h3 id="sam-ai-heading"><Bot size={19} /> SAM AI Chat</h3>
          <p>Uliza swali, pata maelezo ya hatua kwa hatua, notes na mazoezi kwa Kiswahili au English.</p>
        </div>
      </div>
      {messages.length === 0 && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, margin: "18px 0" }}>
          {starters.map((starter) => (
            <button key={starter} type="button" className="text-action" disabled={busy} onClick={() => void send(starter)}>{starter}</button>
          ))}
        </div>
      )}
      <div aria-live="polite" aria-relevant="additions" style={{ display: "grid", gap: 12, margin: "18px 0", minHeight: 80 }}>
        {messages.map((message, index) => (
          <article key={index} style={{ justifySelf: message.role === "user" ? "end" : "start", maxWidth: "92%", padding: 14, borderRadius: 14, background: message.role === "user" ? "var(--primary, #1877f2)" : "var(--surface-muted, #f3f4f6)", color: message.role === "user" ? "#fff" : "inherit", whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
            <b style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, marginBottom: 5 }}>
              {message.role === "user" ? <UserRound size={14} /> : <Bot size={14} />}
              {message.role === "user" ? "Wewe" : "SAM AI"}
            </b>
            {message.content}
          </article>
        ))}
        {busy && <div role="status" style={{ display: "flex", alignItems: "center", gap: 8, color: "var(--text-muted, #667085)" }}><LoaderCircle size={16} className="animate-spin" /> SAM AI inafikiria…</div>}
      </div>
      {error && <p className="form-error" role="alert">{error}</p>}
      <form onSubmit={(event) => { event.preventDefault(); void send(); }} style={{ display: "flex", gap: 8, alignItems: "center" }}>
        <input aria-label="Andika ujumbe kwa SAM AI" value={draft} onChange={(event) => setDraft(event.target.value)} maxLength={1500} placeholder="Andika swali lako hapa…" style={{ flex: 1, minWidth: 0 }} disabled={busy} />
        <button className="primary-btn" type="submit" disabled={busy || !draft.trim()}>{busy ? <LoaderCircle size={17} className="animate-spin" /> : <Send size={17} />} <span>{busy ? "Inatuma…" : "Tuma"}</span></button>
      </form>
      <p className="daily-checkin-note"><BookOpen size={13} /> Majibu ya AI yanaweza kuwa na makosa. Hakiki taarifa muhimu kwa notes na vyanzo rasmi.</p>
    </section>
  );
}
