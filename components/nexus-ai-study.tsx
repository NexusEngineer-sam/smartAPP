"use client";
import { useRef, useState } from "react";
import { ArrowUp, BookOpen, Bot, Check, Code2, GraduationCap, LoaderCircle, MessageSquare, Plus, RotateCcw, Sparkles, UserRound, WandSparkles } from "lucide-react";
type Message = { role: "user" | "assistant"; content: string };
const starters = [
  { icon: BookOpen, title: "Study smarter", prompt: "Nielezee topic ngumu kwa Kiswahili rahisi, hatua kwa hatua." },
  { icon: Code2, title: "Write code", prompt: "Nisaidie kuandika na kuelewa code. Anza kwa kuniuliza ninachotengeneza." },
  { icon: GraduationCap, title: "Exam practice", prompt: "Nitengezee maswali ya kujipima na majibu yake kuhusu topic nitakayokupa." },
  { icon: WandSparkles, title: "Create ideas", prompt: "Nisaidie kubuni wazo jipya la project ya Software Engineering." },
];
const panel: React.CSSProperties = { background: "#fff", border: "1px solid #e5ebf4", borderRadius: 20, boxShadow: "0 16px 42px rgba(25,55,100,.07)" };
const blueButton: React.CSSProperties = { border: 0, borderRadius: 12, background: "linear-gradient(135deg,#1677ff,#4b55d8)", color: "#fff", padding: "11px 15px", fontWeight: 750, display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 8, cursor: "pointer" };
export default function NexusAIStudy() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState<number | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  async function send(value = draft) {
    const prompt = value.trim();
    if (!prompt || busy) return;
    const next: Message[] = [...messages, { role: "user", content: prompt }];
    setMessages(next); setDraft(""); setBusy(true); setError("");
    try {
      const controller = new AbortController();
      abortRef.current = controller;
      const response = await fetch("/api/ai/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ messages: next.slice(-8) }), signal: controller.signal });
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.error || "SAM AI haipatikani kwa sasa.");
      }
      if (!response.body) throw new Error("Streaming haipatikani kwenye kifaa hiki.");
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let reply = "";
      setMessages([...next, { role: "assistant", content: "" }]);
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";
        for (const line of lines) {
          if (!line.startsWith("data:")) continue;
          const payload = line.slice(5).trim();
          if (!payload || payload === "[DONE]") continue;
          try {
            const chunk = JSON.parse(payload);
            const token = chunk?.choices?.[0]?.delta?.content;
            if (typeof token === "string" && token) {
              reply += token;
              setMessages([...next, { role: "assistant", content: reply }]);
            }
          } catch { /* Ignore incomplete or non-JSON SSE records. */ }
        }
        window.setTimeout(() => endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" }), 30);
      }
      if (!reply.trim() && !controller.signal.aborted) throw new Error("SAM AI haijarudisha jibu. Jaribu tena.");
      window.setTimeout(() => endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" }), 80);
    } catch (cause) {
      if (!(cause instanceof Error && cause.name === "AbortError")) setError(cause instanceof Error ? cause.message : "Imeshindikana kuwasiliana na SAM AI.");
    }
    finally { abortRef.current = null; setBusy(false); }
  }
  function stopGeneration() { abortRef.current?.abort(); }
  function resetChat() { if (!busy) { setMessages([]); setDraft(""); setError(""); } }
  async function copyMessage(text: string, index: number) {
    try { await navigator.clipboard.writeText(text); setCopied(index); window.setTimeout(() => setCopied(null), 1500); }
    catch { setError("Copy haikufanikiwa kwenye kifaa hiki."); }
  }
  return (
    <>
    <style jsx global>{`
  @media (max-width: 760px) {
    section[aria-labelledby="sam-ai-heading"] { width: 100% !important; }
    section[aria-labelledby="sam-ai-heading"] > div { grid-template-columns: minmax(0, 1fr) !important; }
    section[aria-labelledby="sam-ai-heading"] > div > aside { display: none !important; }
    section[aria-labelledby="sam-ai-heading"] > div > div {
      min-height: min(680px, calc(100dvh - 185px)) !important;
      border-radius: 16px !important;
    }
    section[aria-labelledby="sam-ai-heading"] > div > div > div:nth-child(2) {
      min-height: 300px !important;
      max-height: calc(100dvh - 350px) !important;
      padding: 16px !important;
    }
    section[aria-labelledby="sam-ai-heading"] h2 { font-size: 22px !important; }
  }
  @media (max-width: 420px) {
    section[aria-labelledby="sam-ai-heading"] header { align-items: flex-start !important; }
    section[aria-labelledby="sam-ai-heading"] header > div:last-child > span { display: none !important; }
    section[aria-labelledby="sam-ai-heading"] form { padding: 10px !important; }
    section[aria-labelledby="sam-ai-heading"] form > div { border-radius: 14px !important; }
  }
  @media (prefers-reduced-motion: reduce) {
    section[aria-labelledby="sam-ai-heading"] * { scroll-behavior: auto !important; }
  }
`}</style>
      <section aria-labelledby="sam-ai-heading" style={{ maxWidth: 1440, margin: "0 auto", color: "#172943" }}>
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 14, marginBottom: 18 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div style={{ width: 48, height: 48, borderRadius: 16, display: "grid", placeItems: "center", color: "#fff", background: "linear-gradient(145deg,#1677ff,#5148d9)", boxShadow: "0 9px 24px #2469e833" }}><Sparkles size={24} /></div>
          <div><div style={{ fontSize: 10, letterSpacing: ".16em", fontWeight: 850, color: "#71829b" }}>NEXUS INTELLIGENCE</div><h2 id="sam-ai-heading" style={{ fontSize: 25, lineHeight: 1.15, letterSpacing: "-.04em", margin: "4px 0", fontWeight: 850 }}>SAM AI <span style={{ color: "#1769e8" }}>Studio</span></h2><p style={{ fontSize: 12, color: "#7b899e", margin: 0 }}>Your campus companion. Ask, learn and build.</p></div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}><span style={{ display: "flex", alignItems: "center", gap: 6, padding: "7px 11px", borderRadius: 30, background: "#effaf4", color: "#16804b", fontSize: 11, fontWeight: 750 }}><span style={{ width: 7, height: 7, borderRadius: "50%", background: "#20b56b" }} /> AI assistant</span><button type="button" aria-label="New conversation" title="New conversation" onClick={resetChat} disabled={busy} style={{ width: 38, height: 38, border: "1px solid #e5ebf4", borderRadius: 12, background: "#fff", color: "#5c6e87", cursor: "pointer" }}><Plus size={17} /></button></div>
      </header>
      <div style={{ display: "grid", gridTemplateColumns: "minmax(190px,.72fr) minmax(0,2fr)", gap: 16, alignItems: "stretch" }}>
        <aside style={{ ...panel, padding: 18, background: "linear-gradient(155deg,#f4f8ff,#fff 75%)", display: "flex", flexDirection: "column", minHeight: 560 }}>
          <div style={{ fontSize: 10, fontWeight: 850, letterSpacing: ".15em", color: "#7b8aa0", marginBottom: 15 }}>YOUR WORKSPACE</div>
          <button type="button" onClick={resetChat} disabled={busy} style={{ ...blueButton, width: "100%" }}><Plus size={16} /> New chat</button>
          <div style={{ padding: 14, borderRadius: 14, border: "1px solid #e5ecf7", background: "#fff", marginTop: 18 }}><b style={{ display: "flex", alignItems: "center", gap: 7, fontSize: 12, marginBottom: 7 }}><Sparkles size={15} color="#1769e8" /> Built for your growth</b><p style={{ fontSize: 11, lineHeight: 1.65, color: "#75849a", margin: 0 }}>Get help with university topics, software projects, writing and problem solving.</p></div>
          <div style={{ padding: 14, borderRadius: 14, border: "1px solid #e5ecf7", background: "#fff", marginTop: 10 }}><b style={{ display: "flex", alignItems: "center", gap: 7, fontSize: 12, marginBottom: 7 }}><BookOpen size={15} color="#1769e8" /> Better answers</b><p style={{ fontSize: 11, lineHeight: 1.65, color: "#75849a", margin: 0 }}>Eleza unachotaka kufanikisha, taja lugha unayopendelea na ongeza maelezo muhimu.</p></div>
          <p style={{ marginTop: "auto", paddingTop: 18, fontSize: 10, lineHeight: 1.6, color: "#8996a8" }}>SAM AI may make mistakes. Verify important academic and technical information.</p>
        </aside>
        <div style={{ ...panel, minWidth: 0, minHeight: 560, display: "flex", flexDirection: "column", overflow: "hidden" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "15px 19px", borderBottom: "1px solid #edf1f7" }}><div><b style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12 }}><Bot size={18} color="#1769e8" /> SAM AI Assistant</b><small style={{ color: "#8a97a9", fontSize: 10 }}>Kiswahili & English</small></div><button type="button" title="Clear chat" aria-label="Clear chat" onClick={resetChat} disabled={busy} style={{ width: 34, height: 34, border: "1px solid #e5ebf4", borderRadius: 10, background: "#fff", color: "#687991", cursor: "pointer" }}><RotateCcw size={15} /></button></div>
          <div style={{ flex: 1, padding: 22, minHeight: 370, maxHeight: 620, overflowY: "auto", background: "radial-gradient(ellipse at 50% 0%,#f2f7ff 0,transparent 55%),#fff" }}>
            {messages.length === 0 ? <div style={{ maxWidth: 550, margin: "34px auto 22px", textAlign: "center" }}>
              <div style={{ width: 66, height: 66, borderRadius: 22, display: "grid", placeItems: "center", margin: "0 auto 17px", color: "#fff", background: "linear-gradient(145deg,#217cff,#5947d6)", boxShadow: "0 12px 30px #306fe633" }}><Bot size={32} /></div>
              <h3 style={{ fontSize: 24, letterSpacing: "-.04em", margin: "0 0 8px", fontWeight: 850 }}>Habari! Nikupe msaada gani?</h3><p style={{ fontSize: 13, lineHeight: 1.7, color: "#75839a", margin: "0 auto", maxWidth: 420 }}>Mimi ni SAM AI, msaidizi wako ndani ya NEXUS. Uliza swali au chagua mojawapo ya njia za kuanza hapa chini.</p>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(2,minmax(0,1fr))", gap: 9, marginTop: 23, textAlign: "left" }}>{starters.map(({ icon: Icon, title, prompt }) => <button key={title} type="button" disabled={busy} onClick={() => void send(prompt)} style={{ display: "flex", alignItems: "flex-start", gap: 10, padding: 12, border: "1px solid #e5ecf7", borderRadius: 13, background: "#fff", color: "#172943", cursor: "pointer", textAlign: "left" }}><span style={{ width: 32, height: 32, flex: "0 0 32px", display: "grid", placeItems: "center", background: "#edf4ff", color: "#1769e8", borderRadius: 10 }}><Icon size={16} /></span><span><b style={{ display: "block", fontSize: 11, margin: "1px 0 4px" }}>{title}</b><small style={{ display: "block", fontSize: 10, lineHeight: 1.45, color: "#8390a3" }}>{prompt}</small></span></button>)}</div>
            </div> : messages.map((message, index) => <article key={index} style={{ display: "flex", flexDirection: message.role === "user" ? "row-reverse" : "row", gap: 10, alignItems: "flex-start", marginBottom: 20, maxWidth: "94%", marginLeft: message.role === "user" ? "auto" : 0 }}>
              <span style={{ width: 30, height: 30, flex: "0 0 30px", borderRadius: 10, display: "grid", placeItems: "center", background: message.role === "user" ? "#1769e8" : "#edf4ff", color: message.role === "user" ? "#fff" : "#1769e8" }}>{message.role === "user" ? <UserRound size={15} /> : <Bot size={16} />}</span>
              <div style={{ minWidth: 0 }}><div style={{ fontSize: 10, fontWeight: 800, color: "#73839a", marginBottom: 5, textAlign: message.role === "user" ? "right" : "left" }}>{message.role === "user" ? "You" : "SAM AI"}</div><div style={{ fontSize: 13, lineHeight: 1.75, whiteSpace: "pre-wrap", overflowWrap: "anywhere", padding: "12px 15px", border: message.role === "user" ? 0 : "1px solid #e8edf5", borderRadius: message.role === "user" ? "15px 4px 15px 15px" : "4px 15px 15px 15px", background: message.role === "user" ? "linear-gradient(135deg,#1769e8,#2858d9)" : "#fff", color: message.role === "user" ? "#fff" : "#25354d", boxShadow: "0 3px 10px #1a31500a" }}>{message.content}</div>{message.role === "assistant" && <button type="button" onClick={() => void copyMessage(message.content, index)} style={{ marginTop: 5, border: 0, background: "transparent", color: "#8997a9", fontSize: 10, display: "flex", alignItems: "center", gap: 5, cursor: "pointer" }}>{copied === index ? <Check size={12} /> : <MessageSquare size={12} />}{copied === index ? "Copied" : "Copy response"}</button>}</div>
            </article>)}
            {busy && <div role="status" style={{ display: "flex", alignItems: "center", gap: 9, color: "#73839a", fontSize: 11, margin: "4px 0 12px 40px" }}><LoaderCircle size={15} className="animate-spin" /> SAM AI is thinking…</div>}<div ref={endRef} />
          </div>
          {error && <p role="alert" style={{ margin: "0 18px 10px", padding: 10, borderRadius: 10, background: "#fff4f3", border: "1px solid #ffd8d4", color: "#b53a32", fontSize: 11 }}>{error}</p>}
          <form onSubmit={(event) => { event.preventDefault(); void send(); }} style={{ padding: "14px 17px 13px", borderTop: "1px solid #edf1f7", background: "#fff" }}>
            <div style={{ display: "flex", alignItems: "flex-end", gap: 9, padding: "9px 10px 9px 14px", border: "1px solid #dfe7f2", borderRadius: 16, background: "#fbfcff" }}>
              <textarea aria-label="Andika ujumbe kwa SAM AI" rows={1} value={draft} onChange={(event) => setDraft(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); void send(); } }} maxLength={1500} placeholder="Message SAM AI… (andika kwa Kiswahili au English)" disabled={busy} style={{ flex: 1, minWidth: 0, maxHeight: 120, resize: "vertical", border: 0, outline: 0, background: "transparent", padding: "7px 0", color: "#1c2d45", font: "inherit", fontSize: 13 }} />
              {busy ? <button type="button" aria-label="Stop generating" onClick={stopGeneration} style={{ ...blueButton, width: 39, height: 39, flex: "0 0 39px", padding: 0, borderRadius: 12, background: "#26364d" }}><span style={{ width: 11, height: 11, borderRadius: 2, background: "#fff" }} /></button> : <button type="submit" aria-label="Send message" disabled={!draft.trim()} style={{ ...blueButton, width: 39, height: 39, flex: "0 0 39px", padding: 0, borderRadius: 12, opacity: !draft.trim() ? .45 : 1 }}><ArrowUp size={20} /></button>}
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 10, padding: "8px 3px 0", color: "#9aa5b5", fontSize: 9 }}><span><Sparkles size={11} /> Powered by SAM AI</span><span>Enter to send · Shift + Enter for new line</span></div>
          </form>
        </div>
      </div>
    </section>
    </>
  );
}
