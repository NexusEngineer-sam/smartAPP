"use client";

import { useState } from "react";
import "./nexus-engine.css";

type Agent = {
  id: string;
  name: string;
  model: string;
  status: "completed" | "failed";
  response?: string;
  error?: string;
};

type CouncilResult = {
  agents: Agent[];
  summary: string;
  github?: { enabled: boolean; note: string };
};

export default function NexusEngineConsole({ userName }: { userName: string }) {
  const [prompt, setPrompt] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<CouncilResult | null>(null);
  const [error, setError] = useState("");

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setResult(null);
    try {
      const response = await fetch("/api/nexus-engine/council", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "NEXUS Council haikupatikana.");
      setResult(data as CouncilResult);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Hitilafu imetokea.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="nexus-engine">
      <header className="nexus-engine-header">
        <a href="/" className="nexus-engine-back">← Rudi NEXUS</a>
        <span className="nexus-engine-status"><i /> ENGINE CONSOLE</span>
      </header>
      <section className="nexus-engine-hero">
        <div className="nexus-engine-mark">N</div>
        <p className="nexus-engine-eyebrow">NEXUS AUTONOMOUS FACTORY</p>
        <h1>Multi-Agent <span>Engine</span></h1>
        <p className="nexus-engine-intro">Karibu {userName}. Elekeza kazi kwa AI Council; agents watachambua kwa pamoja na kuleta mapendekezo ya utekelezaji.</p>
      </section>

      <section className="nexus-engine-agents" aria-label="AI agents">
        <article><b>01</b><strong>Gemini</strong><small>Research & architecture</small><em>Google · Free tier</em></article>
        <article><b>02</b><strong>Groq AI</strong><small>Independent review</small><em>Provider key required</em></article>
        <article className="nexus-engine-lead"><b>03</b><strong>NEXUS</strong><small>Coordination & quality gate</small><em>Review before GitHub</em></article>
      </section>

      <form className="nexus-engine-form" onSubmit={submit}>
        <label htmlFor="nexus-task">PROJECT BRIEF</label>
        <textarea id="nexus-task" value={prompt} onChange={(event) => setPrompt(event.target.value)} maxLength={6000} minLength={8} placeholder="Eleza project, feature au tatizo unalotaka AI Council ichambue..." required />
        <div className="nexus-engine-form-footer">
          <span>{prompt.length}/6000 · Ujumbe hutumwa kwa agents waliowekwa kwenye server</span>
          <button type="submit" disabled={busy || prompt.trim().length < 8}>{busy ? "Inachambua..." : "Run AI Council →"}</button>
        </div>
      </form>

      {error && <div className="nexus-engine-error" role="alert">{error}{error.includes("provider") || error.includes("API") ? <p>Weka GEMINI_API_KEY kwenye Render Environment. <a href="https://aistudio.google.com/api-keys" target="_blank" rel="noreferrer">Pata Gemini API key ↗</a></p> : null}</div>}

      {busy && <div className="nexus-engine-loading"><span /> Agents wanachambua brief yako. Hii inaweza kuchukua sekunde kadhaa.</div>}

      {result && <section className="nexus-engine-results">
        <div className="nexus-engine-result-heading"><div><p className="nexus-engine-eyebrow">COUNCIL REPORT</p><h2>Majibu ya timu</h2></div><span>{result.agents.filter((agent) => agent.status === "completed").length}/{result.agents.length} agents</span></div>
        <p className="nexus-engine-summary">{result.summary}</p>
        {result.agents.map((agent) => <article className="nexus-engine-agent-result" key={agent.id}>
          <div className="nexus-engine-agent-title"><div><strong>{agent.name}</strong><small>{agent.model}</small></div><span className={agent.status === "completed" ? "is-done" : "is-failed"}>{agent.status === "completed" ? "COMPLETED" : "FAILED"}</span></div>
          <div className="nexus-engine-response">{agent.response || agent.error}</div>
        </article>)}
        <div className="nexus-engine-review-note"><strong>GitHub review gate</strong><p>{result.github?.note || "Hakuna mabadiliko yaliyofanywa GitHub."} Hatua inayofuata ni kugeuza mapendekezo yaliyoidhinishwa kuwa branch na Pull Request tofauti.</p></div>
      </section>}

      <footer className="nexus-engine-safety">SAFE MODE · No automatic code execution · No direct commits to main · Your approval is required before merge</footer>
    </main>
  );
}
