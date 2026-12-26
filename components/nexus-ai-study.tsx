"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  ArrowDown, ArrowUp, Bot, Check, ChevronDown, Copy, FileImage, Film,
  LoaderCircle, Menu, MessageSquarePlus, MoreHorizontal, Pencil, Plus,
  Search, Send, Sparkles, Square, Trash2, WandSparkles, X
} from "lucide-react";

type Message = { role: "user" | "assistant"; content: string };
type Conversation = { id: string; title: string; updatedAt: string; createdAt: string };
type CreativeType = "image" | "video";
type SavedMemory = { id: string; category: string; content: string; createdAt: string; updatedAt: string };

function renderInlineMarkdown(text: string, keyPrefix: string) {
  const pattern = /(\*\*[^*]+\*\*|__[^_]+__|(?<!\*)\*[^*\n]+\*(?!\*)|(?<!_)_[^_\n]+_(?!_)|\x60[^\x60]+\x60|\[[^\]]+\]\(https?:\/\/[^\s)]+\))/g;
  return text.split(pattern).filter(Boolean).map((part, index) => {
    const key = keyPrefix + "-" + index;
    if ((part.startsWith("**") && part.endsWith("**")) || (part.startsWith("__") && part.endsWith("__"))) return <strong key={key}>{part.slice(2, -2)}</strong>;
    if ((part.startsWith("*") && part.endsWith("*")) || (part.startsWith("_") && part.endsWith("_"))) return <em key={key}>{part.slice(1, -1)}</em>;
    if (part.charCodeAt(0) === 96 && part.charCodeAt(part.length - 1) === 96) return <code key={key} className="sam-inline-code">{part.slice(1, -1)}</code>;
    const link = part.match(/^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/);
    if (link) return <a key={key} href={link[2]} target="_blank" rel="noreferrer">{link[1]}</a>;
    return part;
  });
}

function SamMarkdown({ content }: { content: string }) {
  const normalized = content.replace(/<br\s*\/?>|&lt;br\s*\/?&gt;/gi, "\n").replace(/\r\n?/g, "\n").replace(/&nbsp;/gi, " ");
  const lines = normalized.split("\n");
  const blocks: ReactNode[] = [];
  let paragraph: string[] = [];
  let list: { ordered: boolean; items: string[] } | null = null;
  let code: string[] | null = null;
  const flushParagraph = () => {
    if (!paragraph.length) return;
    blocks.push(<p key={"p-" + blocks.length}>{paragraph.map((line, i) => <span key={i}>{i > 0 && <br/>}{renderInlineMarkdown(line, "p" + blocks.length + "-" + i)}</span>)}</p>);
    paragraph = [];
  };
  const flushList = () => {
    if (!list) return;
    const Tag = list.ordered ? "ol" : "ul";
    blocks.push(<Tag key={"list-" + blocks.length}>{list.items.map((item, i) => <li key={i}>{renderInlineMarkdown(item, "l" + blocks.length + "-" + i)}</li>)}</Tag>);
    list = null;
  };
  const splitTableRow = (row: string) => row.trim().replace(/^\\|/, "").replace(/\\|$/, "").split(/(?<!\\\\)\\|/).map((cell) => cell.replace(/\\\\\\|/g, "|").trim());
  const isTableRule = (line: string) => /^\\s*\\|?\\s*:?-{3,}:?\\s*(?:\\|\\s*:?-{3,}:?\\s*)+\\|?\\s*$/.test(line);
  for (let lineIndex = 0; lineIndex < lines.length; lineIndex++) {
    const line = lines[lineIndex];
    if (line.includes("|") && lineIndex + 1 < lines.length && isTableRule(lines[lineIndex + 1])) {
      flushParagraph(); flushList();
      const headers = splitTableRow(line);
      const rows: string[][] = [];
      lineIndex += 2;
      while (lineIndex < lines.length && lines[lineIndex].includes("|") && lines[lineIndex].trim()) {
        rows.push(splitTableRow(lines[lineIndex]));
        lineIndex++;
      }
      lineIndex--;
      blocks.push(<div className="sam-table-wrap" key={"table-" + blocks.length}><table className="sam-table"><thead><tr>{headers.map((cell, i) => <th key={i}>{renderInlineMarkdown(cell, "th" + blocks.length + "-" + i)}</th>)}</tr></thead><tbody>{rows.map((row, ri) => <tr key={ri}>{headers.map((_, ci) => <td key={ci}>{renderInlineMarkdown(row[ci] || "", "td" + blocks.length + "-" + ri + "-" + ci)}</td>)}</tr>)}</tbody></table></div>);
      continue;
    }
    const fence = line.match(/^\s*```[\w+-]*\s*$/);
    if (fence) {
      flushParagraph(); flushList();
      if (code) { blocks.push(<pre key={"code-" + blocks.length}><code>{code.join("\n")}</code></pre>); code = null; }
      else code = [];
      continue;
    }
    if (code) { code.push(line); continue; }
    if (!line.trim()) { flushParagraph(); flushList(); continue; }
    const heading = line.match(/^(#{1,4})\s+(.+)$/);
    if (heading) {
      flushParagraph(); flushList();
      const rendered = renderInlineMarkdown(heading[2], "h" + blocks.length);
      if (heading[1].length === 1) blocks.push(<h2 key={"h-" + blocks.length}>{rendered}</h2>);
      else if (heading[1].length === 2) blocks.push(<h3 key={"h-" + blocks.length}>{rendered}</h3>);
      else blocks.push(<h4 key={"h-" + blocks.length}>{rendered}</h4>);
      continue;
    }
    const bullet = line.match(/^\s*(?:[-*+]|•)\s+(.+)$/);
    const numbered = line.match(/^\s*\d+[.)]\s+(.+)$/);
    if (bullet || numbered) {
      flushParagraph();
      const ordered = Boolean(numbered);
      if (list && list.ordered !== ordered) flushList();
      if (!list) list = { ordered, items: [] };
      list.items.push((bullet || numbered)![1]);
      continue;
    }
    if (/^\s*>\s?/.test(line)) {
      flushParagraph(); flushList();
      blocks.push(<blockquote key={"quote-" + blocks.length}>{renderInlineMarkdown(line.replace(/^\s*>\s?/, ""), "q" + blocks.length)}</blockquote>);
      continue;
    }
    flushList(); paragraph.push(line);
  }
  flushParagraph(); flushList();
  if (code) blocks.push(<pre key={"code-" + blocks.length}><code>{code.join("\n")}</code></pre>);
  return <div className="sam-markdown">{blocks}</div>;
}

const suggestions = [
  { icon: "✦", title: "Explain a concept", prompt: "Nielezee concept hii hatua kwa hatua kwa Kiswahili rahisi." },
  { icon: "⌘", title: "Write code", prompt: "Nisaidie kuandika code safi na kuelewa kila sehemu yake." },
  { icon: "▤", title: "Study plan", prompt: "Nisaidie kutengeneza mpango wa kusoma unaotekelezeka." },
  { icon: "↗", title: "Brainstorm ideas", prompt: "Nipe mawazo mapya ya project ya Software Engineering." },
];

export default function NexusAIStudy() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [creativeOpen, setCreativeOpen] = useState(false);
  const [creativeType, setCreativeType] = useState<CreativeType>("image");
  const [creativePrompt, setCreativePrompt] = useState("");
  const [creativeBusy, setCreativeBusy] = useState(false);
  const [creativeStatus, setCreativeStatus] = useState("");
  const [creativeProgress, setCreativeProgress] = useState(0);
  const [creativeResult, setCreativeResult] = useState("");
  const [copied, setCopied] = useState<number | null>(null);
  const [memoryOpen, setMemoryOpen] = useState(false);
  const [memoryEnabled, setMemoryEnabled] = useState(false);
  const [memories, setMemories] = useState<SavedMemory[]>([]);
  const [memoryDraft, setMemoryDraft] = useState("");
  const [memoryCategory, setMemoryCategory] = useState("OTHER");
  const [memoryBusy, setMemoryBusy] = useState(false);
  const [memoryError, setMemoryError] = useState("");
  const [editingMemoryId, setEditingMemoryId] = useState<string | null>(null);
  const [editingMemoryContent, setEditingMemoryContent] = useState("");
  const [editingMemoryCategory, setEditingMemoryCategory] = useState("OTHER");
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  const loadHistory = useCallback(async () => {
    setHistoryLoading(true);
    try {
      const response = await fetch("/api/ai/conversations", { cache: "no-store" });
      if (!response.ok) throw new Error("History haipatikani.");
      const data = await response.json();
      setConversations(Array.isArray(data.conversations) ? data.conversations : []);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Imeshindikana kupakia history.");
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  useEffect(() => { void loadHistory(); }, [loadHistory]);
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, busy]);

  const filteredConversations = useMemo(() => {
    const q = search.trim().toLowerCase();
    return conversations.filter((item) => !q || item.title.toLowerCase().includes(q));
  }, [conversations, search]);

  async function openMemory() {
    setMemoryOpen(true);
    setMemoryError("");
    setMemoryBusy(true);
    try {
      const response = await fetch("/api/ai/memory", { cache: "no-store" });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Memory haipatikani.");
      setMemoryEnabled(Boolean(data.enabled));
      setMemories(Array.isArray(data.memories) ? data.memories : []);
    } catch (cause) {
      setMemoryError(cause instanceof Error ? cause.message : "Imeshindikana kupakia memory.");
    } finally { setMemoryBusy(false); }
  }

  async function changeMemoryEnabled(enabled: boolean) {
    setMemoryBusy(true);
    setMemoryError("");
    try {
      const response = await fetch("/api/ai/memory", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "SET_ENABLED", enabled }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Imeshindikana kubadilisha memory.");
      setMemoryEnabled(Boolean(data.enabled));
    } catch (cause) {
      setMemoryError(cause instanceof Error ? cause.message : "Imeshindikana kubadilisha memory.");
    } finally { setMemoryBusy(false); }
  }

  async function addMemory() {
    if (!memoryDraft.trim() || memoryBusy) return;
    setMemoryBusy(true);
    setMemoryError("");
    try {
      const response = await fetch("/api/ai/memory", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "CREATE", content: memoryDraft.trim(), category: memoryCategory }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Imeshindikana kuhifadhi memory.");
      setMemories((items) => [data.memory, ...items]);
      setMemoryDraft("");
    } catch (cause) {
      setMemoryError(cause instanceof Error ? cause.message : "Imeshindikana kuhifadhi memory.");
    } finally { setMemoryBusy(false); }
  }

  async function saveMemoryEdit() {
    if (!editingMemoryId || !editingMemoryContent.trim() || memoryBusy) return;
    setMemoryBusy(true);
    setMemoryError("");
    try {
      const response = await fetch("/api/ai/memory", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: editingMemoryId, content: editingMemoryContent.trim(), category: editingMemoryCategory }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Imeshindikana kusasisha memory.");
      setMemories((items) => items.map((item) => item.id === editingMemoryId ? { ...item, content: editingMemoryContent.trim(), category: editingMemoryCategory } : item));
      setEditingMemoryId(null);
    } catch (cause) {
      setMemoryError(cause instanceof Error ? cause.message : "Imeshindikana kusasisha memory.");
    } finally { setMemoryBusy(false); }
  }

  async function deleteMemory(id: string) {
    if (memoryBusy) return;
    setMemoryBusy(true);
    setMemoryError("");
    try {
      const response = await fetch("/api/ai/memory", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Imeshindikana kufuta memory.");
      setMemories((items) => items.filter((item) => item.id !== id));
      if (editingMemoryId === id) setEditingMemoryId(null);
    } catch (cause) {
      setMemoryError(cause instanceof Error ? cause.message : "Imeshindikana kufuta memory.");
    } finally { setMemoryBusy(false); }
  }

  async function clearMemories() {
    if (memoryBusy || !memories.length || !window.confirm("Futa kumbukumbu zote za SAM AI kwenye akaunti yako?")) return;
    setMemoryBusy(true);
    setMemoryError("");
    try {
      const response = await fetch("/api/ai/memory", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clearAll: true }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Imeshindikana kufuta memory zote.");
      setMemories([]);
      setEditingMemoryId(null);
    } catch (cause) {
      setMemoryError(cause instanceof Error ? cause.message : "Imeshindikana kufuta memory zote.");
    } finally { setMemoryBusy(false); }
  }

  function newChat() {
    if (busy) return;
    setActiveId(null);
    setMessages([]);
    setDraft("");
    setError("");
    setSidebarOpen(false);
    inputRef.current?.focus();
  }

  async function openConversation(id: string) {
    if (busy) return;
    setError("");
    try {
      const response = await fetch("/api/ai/conversations/" + encodeURIComponent(id), { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Imeshindikana kufungua mazungumzo.");
      setActiveId(id);
      setMessages(Array.isArray(data.conversation?.messages) ? data.conversation.messages : []);
      setSidebarOpen(false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Imeshindikana kufungua mazungumzo.");
    }
  }

  async function removeConversation(id: string) {
    if (busy) return;
    try {
      const response = await fetch("/api/ai/conversations/" + encodeURIComponent(id), { method: "DELETE" });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Imeshindikana kufuta chat.");
      setConversations((items) => items.filter((item) => item.id !== id));
      if (activeId === id) newChat();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Imeshindikana kufuta chat.");
    }
  }

  async function persistConversation(id: string, next: Message[], title: string) {
    const response = await fetch("/api/ai/conversations/" + encodeURIComponent(id), {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messages: next, title }),
    });
    if (!response.ok) throw new Error("Jibu limepatikana lakini history haijahifadhiwa. Jaribu tena.");
    await loadHistory();
  }

  async function send(value = draft) {
    const prompt = value.trim();
    if (!prompt || busy) return;
    const base = messages;
    const next: Message[] = [...base, { role: "user", content: prompt }];
    setMessages(next);
    setDraft("");
    setBusy(true);
    setError("");
    let conversationId = activeId;
    let reply = "";

    try {
      if (!conversationId) {
        const created = await fetch("/api/ai/conversations", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ title: prompt.slice(0, 64) }),
        });
        const createdData = await created.json();
        if (!created.ok) throw new Error(createdData.error || "Imeshindikana kuanzisha chat.");
        conversationId = createdData.conversation.id as string;
        setActiveId(conversationId);
      }

      const controller = new AbortController();
      abortRef.current = controller;
      const response = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: next.slice(-10) }),
        signal: controller.signal,
      });
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.error || "SAM AI haipatikani kwa sasa.");
      }
      if (!response.body) throw new Error("Streaming haipatikani kwenye kifaa hiki.");

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      setMessages([...next, { role: "assistant", content: "" }]);

      while (true) {
        const { value: chunk, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(chunk, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";
        for (const line of lines) {
          if (!line.startsWith("data:")) continue;
          const payload = line.slice(5).trim();
          if (!payload || payload === "[DONE]") continue;
          try {
            const event = JSON.parse(payload);
            const token = event?.choices?.[0]?.delta?.content;
            if (typeof token === "string" && token) {
              reply += token;
              setMessages([...next, { role: "assistant", content: reply }]);
            }
          } catch { /* Ignore non-data SSE frames. */ }
        }
      }
      if (!reply.trim() && !controller.signal.aborted) throw new Error("SAM AI haijarudisha jibu. Jaribu tena.");
      if (reply.trim() && conversationId) {
        await persistConversation(conversationId, [...next, { role: "assistant", content: reply }], base.length ? (conversations.find((c) => c.id === conversationId)?.title || prompt.slice(0, 64)) : prompt.slice(0, 64));
      }
    } catch (cause) {
      if (cause instanceof Error && cause.name === "AbortError") {
        // Keep the user's prompt and any partial answer recoverable after Stop.
        const recovered: Message[] = reply.trim()
          ? [...next, { role: "assistant", content: reply }]
          : next;
        setMessages(recovered);
        if (conversationId) {
          try {
            const title = base.length
              ? (conversations.find((item) => item.id === conversationId)?.title || prompt.slice(0, 64))
              : prompt.slice(0, 64);
            await persistConversation(conversationId, recovered, title);
          } catch {
            setError("Generation imesimamishwa. Mazungumzo haya hayajahifadhiwa kikamilifu; jaribu tena.");
          }
        }
      } else {
        // Restore the prompt to the composer so a transient failure never loses user input.
        setMessages(base);
        setDraft(prompt);
        setError(cause instanceof Error ? cause.message : "Imeshindikana kuwasiliana na SAM AI.");
      }
    } finally {
      abortRef.current = null;
      setBusy(false);
      void loadHistory();
    }
  }

  function stopGeneration() { abortRef.current?.abort(); }
  async function copyMessage(text: string, index: number) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(index);
      window.setTimeout(() => setCopied(null), 1400);
    } catch { setError("Copy haikufanikiwa kwenye kifaa hiki."); }
  }

  async function generateCreative() {
    if (!creativePrompt.trim() || creativeBusy) return;
    setCreativeBusy(true);
    setCreativeStatus("");
    try {
      const response = await fetch("/api/ai/creative", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: creativeType, prompt: creativePrompt.trim(), options: creativeType === "image" ? { aspect_ratio: "1:1", quality: "standard" } : { duration_seconds: 5, resolution: "720p" } }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Creative service haipatikani.");
      const jobId = data.job_id || data.id;
      if (!jobId) {
        setCreativeStatus("Ombi limepokelewa na creative service, lakini haikurudisha job ID.");
        return;
      }
      setCreativeStatus("Job imepokelewa. Inaandaliwa…");
      setCreativeProgress(2);
      setCreativeResult("");
      for (let attempt = 0; attempt < 60; attempt++) {
        await new Promise((resolve) => window.setTimeout(resolve, 3000));
        const check = await fetch("/api/ai/creative/" + encodeURIComponent(jobId), { cache: "no-store" });
        const state = await check.json().catch(() => ({}));
        if (!check.ok) throw new Error(state.error || "Imeshindikana kufuatilia generation job.");
        const status = String(state.status || "RUNNING").toUpperCase();
        setCreativeProgress(Math.max(2, Math.min(100, Number(state.progress) || (status === "SUCCEEDED" ? 100 : 5 + attempt))));
        setCreativeStatus(status === "SUCCEEDED" ? "Generation imekamilika." : status === "FAILED" ? (state.error || "Generation imeshindikana.") : "Inaendelea kutengeneza… " + status);
        const resultUrl = state.result_url || state.output_url || state.asset?.url;
        if (resultUrl) setCreativeResult(String(resultUrl));
        if (status === "SUCCEEDED") return;
        if (status === "FAILED" || status === "CANCELLED") throw new Error(state.error || "Generation haikukamilika.");
      }
      throw new Error("Generation imechukua muda mrefu. Angalia job history baadaye.");
    } catch (cause) {
      setCreativeStatus(cause instanceof Error ? cause.message : "Imeshindikana kuanzisha generation.");
    } finally { setCreativeBusy(false); }
  }

  return (
    <section className="sam-workspace" aria-label="SAM AI workspace">
      <style jsx global>{`
        .sam-workspace{--sam-blue:#1769e8;--sam-ink:#202b3b;display:flex!important;flex-direction:row!important;align-items:stretch!important;width:100%!important;min-width:0!important;height:calc(100dvh - 170px)!important;min-height:560px!important;max-height:920px!important;overflow:hidden!important;position:relative!important;isolation:isolate;background:#fff!important;border:1px solid #e8edf3;border-radius:18px;color:var(--sam-ink);box-shadow:0 8px 30px rgba(24,44,75,.045);font-family:var(--font,'DM Sans',Arial,sans-serif)!important;font-size:14px!important;line-height:1.5!important;letter-spacing:normal!important;text-align:left!important;white-space:normal!important;word-break:normal!important}
        .sam-workspace *{box-sizing:border-box!important;letter-spacing:normal}
        .sam-side{width:250px;flex:0 0 250px;display:flex;flex-direction:column;min-width:0;min-height:0;padding:14px 12px;background:#f8fafc;border-right:1px solid #edf0f4}
        .sam-brand{display:flex;align-items:center;gap:10px;padding:7px 8px 17px;font-weight:800}
        .sam-brand-mark{width:34px;height:34px;flex:0 0 34px;border-radius:11px;background:linear-gradient(145deg,#287eff,#3158d8);display:grid;place-items:center;color:#fff}
        .sam-new{width:100%;height:42px;flex:0 0 42px;display:flex;align-items:center;gap:10px;padding:0 12px;border:1px solid #e2e7ee;border-radius:11px;background:#fff;color:#28374a;font-size:13px;font-weight:700}
        .sam-history-label{font-size:10px;font-weight:800;color:#9aa4b2;padding:22px 8px 8px}
        .sam-search{height:36px;display:flex;align-items:center;gap:8px;padding:0 10px;border:1px solid #e7ebf0;border-radius:9px;background:#fff;color:#8c97a6}
        .sam-search input{width:100%;min-width:0;border:0;outline:0;background:transparent;font-size:12px;color:#27364a}
        .sam-history-list{overflow:auto;flex:1;min-height:0;padding-top:8px}
        .sam-history-item{width:100%;min-width:0;display:flex;align-items:center;gap:7px;padding:9px 8px;border:0;border-radius:9px;background:transparent;color:#526074;text-align:left;font-size:12px}
        .sam-history-item span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1}
        .sam-side-foot{border-top:1px solid #e9edf2;padding:12px 6px 2px;color:#8490a0;font-size:10px;line-height:1.6}
        .sam-main{display:flex;flex:1 1 0;flex-direction:column;position:relative;min-width:0;min-height:0;height:100%;overflow:hidden;background:#fff}
        .sam-top{height:58px;min-height:58px;flex:0 0 58px;border-bottom:1px solid #eff2f5;display:flex;align-items:center;justify-content:space-between;gap:8px;padding:0 16px}
        .sam-top-left{display:flex;align-items:center;gap:9px;min-width:0;font-size:14px;font-weight:750}
        .sam-top-left>span{min-width:0;white-space:nowrap}.sam-top-sub{font-size:10px;color:#98a2b0;font-weight:500}
        .sam-top-actions{display:flex;align-items:center;gap:6px;flex:0 0 auto}
        .sam-icon-btn{width:35px;height:35px;flex:0 0 35px;border:1px solid #e9edf2;border-radius:10px;background:#fff;color:#647286;display:grid;place-items:center}
        .sam-online{font-size:10px;color:#19865a;background:#edf9f2;border-radius:20px;padding:6px 9px;font-weight:700;white-space:nowrap}
        .sam-scroll{display:block;flex:1 1 0;min-width:0;min-height:0;overflow-x:hidden;overflow-y:auto;padding:24px 20px;overscroll-behavior:contain}
        .sam-content{display:block;width:100%;max-width:790px;min-width:0;margin:0 auto}
        .sam-welcome{display:flex;flex-direction:column;align-items:center;width:100%;max-width:650px;margin:30px auto;padding:12px 0;text-align:center}
        .sam-orb{width:58px;height:58px;flex:0 0 58px;margin:0 auto 18px;border-radius:19px;display:grid;place-items:center;color:#fff;background:linear-gradient(145deg,#287eff,#4359d7);box-shadow:0 10px 25px #2a6fe52a}
        .sam-welcome h2{display:block;width:100%;max-width:100%;margin:0 0 10px;padding:0;color:#202b3b;font-size:clamp(22px,3vw,28px);font-weight:760;line-height:1.25;white-space:normal;overflow-wrap:normal;word-break:normal}
        .sam-welcome p{display:block;width:100%;max-width:490px;margin:0 auto;color:#68778b;font-size:13px;font-weight:400;line-height:1.7;white-space:normal;overflow-wrap:break-word;word-break:normal}
        .sam-suggestions{display:grid;width:100%;max-width:560px;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px;margin:24px auto 0;text-align:left}
        .sam-suggestion{display:flex;align-items:flex-start;gap:10px;min-width:0;min-height:70px;padding:12px;border:1px solid #e9edf2;border-radius:12px;background:#fff;color:#314158;text-align:left}
        .sam-suggestion i{font-style:normal;flex:0 0 29px;width:29px;height:29px;border-radius:9px;background:#edf4ff;color:#1769e8;display:grid;place-items:center;font-weight:800}
        .sam-suggestion span{display:block;flex:1;min-width:0;white-space:normal;overflow-wrap:break-word}
        .sam-suggestion b{display:block;margin:1px 0 4px;font-size:12px;line-height:1.4;white-space:normal}
        .sam-suggestion small{display:block;color:#8792a1;font-size:11px;line-height:1.5;white-space:normal;overflow-wrap:break-word}
        .sam-message{display:flex;align-items:flex-start;gap:12px;width:100%;max-width:790px;min-width:0;margin:0 auto 24px}
        .sam-message.user{flex-direction:row-reverse}.sam-avatar{width:32px;height:32px;flex:0 0 32px;border-radius:10px;display:grid;place-items:center;background:#edf4ff;color:#1769e8}
        .sam-message.user .sam-avatar{background:#1769e8;color:#fff}
        .sam-message-body{flex:1 1 0;width:0;min-width:0;max-width:calc(100% - 44px)}
        .sam-message.user .sam-message-body{text-align:right}
        .sam-message-name{margin:1px 0 6px;color:#8994a3;font-size:10px;font-weight:750;line-height:1.4}
        .sam-table-wrap{max-width:100%;overflow-x:auto;border:1px solid #e6ebf2;border-radius:10px}
        .sam-table{width:100%;border-collapse:collapse;font-size:13px;line-height:1.5}
        .sam-table th,.sam-table td{padding:9px 11px;text-align:left;vertical-align:top;border-bottom:1px solid #edf0f5;overflow-wrap:anywhere}
        .sam-table th{background:#f5f8fc;color:#34465d;font-weight:750}
        .sam-table tr:last-child td{border-bottom:0}
        .sam-markdown{display:grid;gap:10px;min-width:0;line-height:1.75}
        .sam-markdown p{margin:0;white-space:normal;overflow-wrap:anywhere}
        .sam-markdown h2,.sam-markdown h3,.sam-markdown h4{margin:5px 0 0;color:#1d2b40;font-weight:800;line-height:1.35}
        .sam-markdown h2{font-size:19px}.sam-markdown h3{font-size:16px}.sam-markdown h4{font-size:14px}
        .sam-markdown ul,.sam-markdown ol{margin:0;padding-left:23px;display:grid;gap:5px}
        .sam-markdown li{padding-left:3px}
        .sam-markdown blockquote{margin:0;padding:9px 13px;border-left:3px solid #8bb8f5;background:#f5f8fd;border-radius:0 9px 9px 0;color:#52647b}
        .sam-markdown pre{max-width:100%;overflow-x:auto;margin:2px 0;padding:13px 14px;border:1px solid #e5eaf1;border-radius:11px;background:#f6f8fb;color:#24364d;font:12px/1.65 ui-monospace,SFMono-Regular,Menlo,monospace;white-space:pre}
        .sam-inline-code{padding:2px 5px;border-radius:5px;background:#eef3fa;color:#24518b;font:.9em ui-monospace,SFMono-Regular,Menlo,monospace;overflow-wrap:anywhere}
        .sam-markdown a{color:#1769e8;text-decoration:underline;text-underline-offset:2px}
        .sam-markdown hr{width:100%;border:0;border-top:1px solid #e8edf3;margin:2px 0}
        .sam-message-text{display:block;max-width:100%;color:#27364a;font-size:14px;font-weight:400;line-height:1.75;white-space:pre-wrap;overflow-wrap:anywhere;word-break:normal}
        .sam-message.user .sam-message-text{display:inline-block;max-width:100%;padding:10px 14px;background:#1769e8;color:#fff;border-radius:16px 5px 16px 16px;text-align:left}
        .sam-message-actions{display:flex;gap:8px;margin-top:7px}.sam-message-actions button{display:inline-flex;align-items:center;gap:5px;border:0;background:transparent;color:#9aa4b0;font-size:10px;padding:3px}
        .sam-thinking{display:flex;align-items:center;gap:9px;margin:0 0 20px 44px;color:#8b96a5;font-size:11px}
        .sam-error{width:100%;max-width:790px;margin:0 auto 10px;padding:10px 12px;border-radius:10px;background:#fff5f3;border:1px solid #ffded8;color:#a53b32;font-size:11px;line-height:1.5}
        .sam-composer-wrap{flex:0 0 auto;width:100%;min-width:0;padding:10px 16px 12px;background:#fff;border-top:1px solid #f0f2f5}
        .sam-composer{width:100%;max-width:790px;min-width:0;margin:0 auto;border:1px solid #dfe5ed;border-radius:16px;background:#fff;box-shadow:0 5px 18px rgba(31,52,82,.06);padding:9px 11px 8px}
        .sam-composer textarea{display:block;width:100%;min-width:0;min-height:38px;max-height:130px;resize:none;overflow-x:hidden;overflow-y:auto;border:0;outline:0;background:transparent;padding:7px 4px;color:#25354a;font-family:inherit;font-size:16px;font-weight:400;line-height:1.55;letter-spacing:normal;white-space:pre-wrap;overflow-wrap:anywhere}
        .sam-composer textarea::placeholder{color:#a1aab6}.sam-composer-bottom{display:flex;align-items:center;justify-content:space-between;gap:10px;padding-top:5px}
        .sam-tool-row{display:flex;align-items:center;gap:5px;min-width:0}.sam-tool{height:32px;display:flex;align-items:center;gap:6px;padding:0 9px;border:0;border-radius:8px;background:transparent;color:#758296;font-size:11px;font-weight:650}
        .sam-send{width:36px;height:36px;flex:0 0 36px;border:0;border-radius:11px;background:#1769e8;color:#fff;display:grid;place-items:center}.sam-send:disabled{opacity:.35}.sam-send.stop{background:#27364a}
        .sam-disclaimer{text-align:center;font-size:9px;line-height:1.4;color:#a0a9b5;padding-top:7px}
        .sam-modal-backdrop{position:absolute;inset:0;z-index:20;background:#15243a88;display:grid;place-items:center;padding:18px}
        .sam-modal{width:min(440px,100%);max-height:90%;overflow:auto;background:#fff;border-radius:17px;padding:20px;box-shadow:0 24px 70px #14243a33;color:#263449}
        .sam-modal h3{margin:0 0 6px;font-size:18px;line-height:1.3}.sam-modal p{font-size:12px;color:#7f8a99;line-height:1.6}
        .sam-modal textarea{width:100%;min-height:110px;resize:vertical;border:1px solid #e0e6ef;border-radius:11px;padding:11px;font:400 13px/1.55 inherit;color:#25354a}
        .sam-modal-actions{display:flex;justify-content:flex-end;gap:8px;flex-wrap:wrap;margin-top:14px}
        .sam-primary,.sam-secondary{min-height:38px;border-radius:10px;padding:9px 13px;font-size:12px;font-weight:700}
        .sam-primary{border:0;background:#1769e8;color:#fff}.sam-secondary{border:1px solid #e2e7ee;background:#fff;color:#58677a}
        .sam-creative-tabs{display:flex;gap:6px;padding:4px;background:#f2f5f9;border-radius:10px;margin:15px 0}
        .sam-creative-tabs button{flex:1;border:0;border-radius:8px;padding:9px;background:transparent;color:#718094;font-size:12px;font-weight:700}
        .sam-creative-tabs button.active{background:#fff;color:#1769e8;box-shadow:0 1px 4px #17243a12}
        .sam-status-note{margin-top:12px;padding:10px;border-radius:9px;background:#f5f8fc;color:#67768a;font-size:11px;line-height:1.55;overflow-wrap:anywhere}
        @media(max-width:760px){
          .sam-workspace{height:calc(100dvh - 88px)!important;min-height:430px!important;max-height:none!important;border-radius:12px}
          .sam-side{position:absolute;z-index:15;inset:0 auto 0 0;width:min(290px,86vw);transform:translateX(-105%);transition:transform .2s ease;box-shadow:18px 0 45px #17243a22}.sam-side.open{transform:translateX(0)}
          .sam-top{height:54px;min-height:54px;flex-basis:54px;padding:0 9px}.sam-top-left{gap:7px;font-size:13px}.sam-top-sub{display:none}
          .sam-top-actions{gap:4px}.sam-icon-btn{width:32px;height:32px;flex-basis:32px}.sam-online{font-size:9px;padding:5px 7px}
          .sam-scroll{padding:16px 12px 12px}.sam-welcome{margin:12px auto 20px;padding:8px 0}
          .sam-orb{width:48px;height:48px;flex-basis:48px;border-radius:15px;margin-bottom:13px}
          .sam-welcome h2{font-size:clamp(21px,6vw,25px);line-height:1.25;margin-bottom:9px}.sam-welcome p{font-size:13px;line-height:1.65;padding:0 4px}
          .sam-suggestions{grid-template-columns:1fr;gap:8px;margin-top:17px}.sam-suggestion{min-height:58px;padding:10px}
          .sam-message{gap:9px;margin-bottom:18px}.sam-message-text{font-size:14px;line-height:1.7}
          .sam-composer-wrap{padding:8px 9px max(8px,env(safe-area-inset-bottom))}.sam-tool{padding:0 7px}.sam-disclaimer{font-size:9px}
          .app-shell .page-content:has(.sam-workspace){padding:10px 10px calc(10px + env(safe-area-inset-bottom))!important}
          .app-shell .page-content:has(.sam-workspace) .sam-workspace{height:calc(100dvh - 84px)!important;min-height:0!important}
        }
        @media(max-height:650px) and (max-width:760px){.sam-workspace{height:calc(100dvh - 82px)!important;min-height:320px!important}.sam-welcome{margin:5px auto 12px}.sam-orb{width:40px;height:40px;flex-basis:40px;margin-bottom:8px}.sam-suggestions{margin-top:10px}}
      `}</style>

      <aside className={`sam-side ${sidebarOpen ? "open" : ""}`}>
        <div className="sam-brand"><span className="sam-brand-mark"><Sparkles size={18}/></span><span>SAM AI</span><span style={{fontSize:9,color:"#9aa4b2",fontWeight:600}}>by NEXUS</span></div>
        <button className="sam-new" onClick={newChat}><Plus size={16}/> New chat</button>
        <div className="sam-history-label">YOUR CHATS</div>
        <label className="sam-search"><Search size={14}/><input value={search} onChange={(e)=>setSearch(e.target.value)} placeholder="Search conversations"/></label>
        <div className="sam-history-list">
          {historyLoading ? <div style={{padding:12,color:"#9aa4b2",fontSize:11}}>Loading history…</div> :
           filteredConversations.length ? filteredConversations.map((item)=>(
            <div key={item.id} className="sam-history-item-wrap" style={{display:"flex",alignItems:"center"}}>
              <button className={`sam-history-item ${activeId===item.id?"active":""}`} style={{flex:1,minWidth:0}} onClick={()=>void openConversation(item.id)}><MessageSquarePlus size={14}/><span>{item.title || "New chat"}</span></button>
              <button title="Delete conversation" aria-label="Delete conversation" onClick={()=>void removeConversation(item.id)} style={{border:0,background:"transparent",color:"#9aa4b2",padding:"6px",cursor:"pointer"}}><Trash2 size={13}/></button>
            </div>
           )) : <div style={{padding:"12px 8px",fontSize:11,color:"#9aa4b2"}}>{search ? "No matching chats." : "Your conversations will appear here."}</div>}
        </div>
        <div className="sam-side-foot">SAM AI · NEXUS Team<br/>Conversations are private to your account.</div>
      </aside>

      <main className="sam-main">
        <header className="sam-top">
          <div className="sam-top-left"><button className="sam-icon-btn" aria-label="Open chat history" onClick={()=>setSidebarOpen(v=>!v)}><Menu size={17}/></button><span>Chat <span className="sam-top-sub">· SAM AI Assistant</span></span></div>
          <div className="sam-top-actions"><span className="sam-online">● Private</span><button className="sam-icon-btn" title="SAM AI Memory" aria-label="SAM AI Memory" onClick={()=>void openMemory()}><Sparkles size={16}/></button><button className="sam-icon-btn" title="New chat" onClick={newChat}><Plus size={17}/></button><button className="sam-icon-btn" title="Create image or video" onClick={()=>{setCreativeOpen(true);setCreativeStatus("");}}><WandSparkles size={16}/></button></div>
        </header>

        <div className="sam-scroll">
          <div className="sam-content">
            {!messages.length ? <div className="sam-welcome">
              <div className="sam-orb"><Bot size={29}/></div>
              <h2>What can I help you with?</h2>
              <p>Mimi ni SAM AI, msaidizi wa NEXUS. Uliza swali, jifunze, andika code au panga wazo lako. Ninaweza pia kutumia profaili, ratiba na muhtasari wa matumizi yako uliopo NEXUS kwa ruhusa ya akaunti yako.</p>
              <div className="sam-suggestions">{suggestions.map((item)=>(
                <button key={item.title} className="sam-suggestion" onClick={()=>void send(item.prompt)}><i>{item.icon}</i><span><b>{item.title}</b><small>{item.prompt}</small></span></button>
              ))}</div>
            </div> : messages.map((message,index)=>(
              <article key={index} className={`sam-message ${message.role}`}>
                <span className="sam-avatar">{message.role==="assistant"?<Bot size={17}/>:<span style={{fontSize:11,fontWeight:800}}>Y</span>}</span>
                <div className="sam-message-body"><div className="sam-message-name">{message.role==="assistant"?"SAM AI":"You"}</div><div className="sam-message-text">{message.role === "assistant" ? <SamMarkdown content={message.content}/> : message.content}</div>
                  {message.role==="assistant" && message.content && <div className="sam-message-actions"><button onClick={()=>void copyMessage(message.content,index)}>{copied===index?<Check size={12}/>:<Copy size={12}/>} {copied===index?"Copied":"Copy"}</button></div>}
                </div>
              </article>
            ))}
            {busy && <div className="sam-thinking"><LoaderCircle size={15} className="animate-spin"/> SAM AI is thinking…</div>}
            <div ref={endRef}/>
          </div>
        </div>

        {error && <div className="sam-error" role="alert">{error}</div>}
        <div className="sam-composer-wrap">
          <form className="sam-composer" onSubmit={(e)=>{e.preventDefault();void send();}}>
            <textarea ref={inputRef} rows={1} value={draft} onChange={(e)=>setDraft(e.target.value)} onKeyDown={(e)=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();void send();}}} maxLength={12000} placeholder="Message SAM AI…" disabled={busy}/>
            <div className="sam-composer-bottom">
              <div className="sam-tool-row">
                <button type="button" className="sam-tool" onClick={()=>{setCreativeType("image");setCreativeOpen(true);setCreativeStatus("");}}><FileImage size={15}/><span>Create image</span></button>
                <button type="button" className="sam-tool" onClick={()=>{setCreativeType("video");setCreativeOpen(true);setCreativeStatus("");}}><Film size={15}/><span>Create video</span></button>
              </div>
              {busy ? <button type="button" className="sam-send stop" aria-label="Stop generating" onClick={stopGeneration}><Square size={13}/></button> : <button type="submit" className="sam-send" aria-label="Send message" disabled={!draft.trim()}><ArrowUp size={19}/></button>}
            </div>
          </form>
          <div className="sam-disclaimer">SAM AI can make mistakes. Check important information. · Enter to send, Shift + Enter for new line.</div>
        </div>

        {memoryOpen && <div className="sam-modal-backdrop" onMouseDown={(e)=>{if(e.target===e.currentTarget)setMemoryOpen(false);}}>
          <div className="sam-modal" role="dialog" aria-modal="true" aria-labelledby="sam-memory-title" style={{maxHeight:"85%",overflowY:"auto"}}>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:10}}>
              <div><h3 id="sam-memory-title">SAM AI Memory</h3><p style={{margin:"4px 0 0"}}>Wewe ndiye unayedhibiti taarifa ambazo SAM AI inaweza kukumbuka.</p></div>
              <button className="sam-icon-btn" onClick={()=>setMemoryOpen(false)} aria-label="Close memory"><X size={16}/></button>
            </div>
            <label style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:12,padding:"13px 0",borderBottom:"1px solid #edf0f4",fontSize:12,fontWeight:700}}>
              <span>Enable saved memory<br/><small style={{fontWeight:400,color:"#8490a0"}}>SAM AI itatumia kumbukumbu hizi kwenye mazungumzo yajayo.</small></span>
              <input type="checkbox" checked={memoryEnabled} disabled={memoryBusy} onChange={(e)=>void changeMemoryEnabled(e.target.checked)} style={{width:19,height:19,accentColor:"#1769e8"}}/>
            </label>
            {memoryEnabled && <div style={{paddingTop:13}}>
              <textarea value={memoryDraft} onChange={(e)=>setMemoryDraft(e.target.value)} maxLength={500} placeholder="Andika jambo unalotaka SAM AI ikumbuke (mfano: napendelea majibu ya Kiswahili na mifano ya vitendo)." />
              <div style={{display:"flex",gap:8,marginTop:8}}>
                <select value={memoryCategory} onChange={(e)=>setMemoryCategory(e.target.value)} style={{flex:1,minWidth:0,border:"1px solid #e0e6ef",borderRadius:9,padding:"9px",fontSize:12,background:"#fff"}}>
                  <option value="PREFERENCE">Preference</option><option value="PROJECT">Project</option><option value="GOAL">Goal</option><option value="OTHER">Other</option>
                </select>
                <button className="sam-primary" disabled={!memoryDraft.trim()||memoryBusy} onClick={()=>void addMemory()}>Save memory</button>
              </div>
            </div>}
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginTop:16}}>
              <b style={{fontSize:12}}>Saved memories ({memories.length})</b>
              <button className="sam-secondary" disabled={!memories.length||memoryBusy} onClick={()=>void clearMemories()} style={{padding:"7px 9px"}}>Clear all</button>
            </div>
            {memoryBusy && <div style={{fontSize:11,color:"#8490a0",padding:"8px 0"}}>Updating…</div>}
            {!memoryBusy && !memories.length && <div className="sam-status-note">Bado hakuna kumbukumbu zilizohifadhiwa.</div>}
            <div style={{display:"grid",gap:8,marginTop:9}}>
              {memories.map((item)=>(
                <div key={item.id} style={{border:"1px solid #e8edf3",borderRadius:10,padding:10}}>
                  {editingMemoryId===item.id ? <>
                    <select value={editingMemoryCategory} onChange={(e)=>setEditingMemoryCategory(e.target.value)} style={{width:"100%",border:"1px solid #e0e6ef",borderRadius:8,padding:8,marginBottom:7,background:"#fff"}}>
                      <option value="PREFERENCE">Preference</option><option value="PROJECT">Project</option><option value="GOAL">Goal</option><option value="OTHER">Other</option>
                    </select>
                    <textarea value={editingMemoryContent} onChange={(e)=>setEditingMemoryContent(e.target.value)} maxLength={500}/>
                    <div className="sam-modal-actions"><button className="sam-secondary" onClick={()=>setEditingMemoryId(null)}>Cancel</button><button className="sam-primary" disabled={!editingMemoryContent.trim()||memoryBusy} onClick={()=>void saveMemoryEdit()}>Save changes</button></div>
                  </> : <>
                    <div style={{fontSize:9,fontWeight:800,color:"#1769e8",letterSpacing:".08em",marginBottom:5}}>{item.category}</div>
                    <div style={{fontSize:12,lineHeight:1.6,color:"#334155",overflowWrap:"anywhere"}}>{item.content}</div>
                    <div className="sam-modal-actions">
                      <button className="sam-secondary" disabled={memoryBusy} onClick={()=>{setEditingMemoryId(item.id);setEditingMemoryContent(item.content);setEditingMemoryCategory(item.category);}}>Edit</button>
                      <button className="sam-secondary" disabled={memoryBusy} onClick={()=>void deleteMemory(item.id)}>Delete</button>
                    </div>
                  </>}
                </div>
              ))}
            </div>
            {memoryError && <div className="sam-error" role="alert" style={{marginTop:10}}>{memoryError}</div>}
            <div className="sam-status-note">Kumbukumbu zimefungwa kwa akaunti yako. Zitatumika tu ukiwasha kipengele hiki. Usihifadhi nywila, PIN, API keys au taarifa nyeti.</div>
            <div className="sam-modal-actions"><button className="sam-secondary" onClick={()=>setMemoryOpen(false)}>Close</button></div>
          </div>
        </div>}
        {creativeOpen && <div className="sam-modal-backdrop" onMouseDown={(e)=>{if(e.target===e.currentTarget)setCreativeOpen(false);}}>
          <div className="sam-modal" role="dialog" aria-modal="true" aria-labelledby="sam-creative-title">
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}><div><h3 id="sam-creative-title">NEXUS Creative Studio</h3><p style={{margin:"4px 0 0"}}>Tengeneza picha au video kwa maelezo yako.</p></div><button className="sam-icon-btn" onClick={()=>setCreativeOpen(false)} aria-label="Close"><X size={16}/></button></div>
            <div className="sam-creative-tabs"><button className={creativeType==="image"?"active":""} onClick={()=>{setCreativeType("image");setCreativeStatus("");}}>Image</button><button className={creativeType==="video"?"active":""} onClick={()=>{setCreativeType("video");setCreativeStatus("");}}>Video</button></div>
            <textarea value={creativePrompt} onChange={(e)=>setCreativePrompt(e.target.value)} placeholder={creativeType==="image"?"Describe the image you want to create…":"Describe the video you want to create…"}/>
            <div className="sam-status-note">Generation inahitaji NEXUS GPU worker. Kama worker haijaunganishwa bado, mfumo utaonyesha hali halisi badala ya kutengeneza matokeo ya bandia.</div>
            {creativeStatus && <div className="sam-status-note" role="status">{creativeStatus}{creativeBusy || creativeProgress > 0 ? <div style={{height:5,background:"#e5ebf3",borderRadius:9,marginTop:8,overflow:"hidden"}}><div style={{height:"100%",width:creativeProgress+"%",background:"#1769e8",transition:"width .25s"}}/></div> : null}{creativeResult && <div style={{marginTop:8}}><a href={creativeResult} target="_blank" rel="noreferrer">Open generated result</a></div>}</div>}
            <div className="sam-modal-actions"><button className="sam-secondary" onClick={()=>setCreativeOpen(false)}>Close</button><button className="sam-primary" disabled={!creativePrompt.trim()||creativeBusy} onClick={()=>void generateCreative()}>{creativeBusy?"Submitting…":creativeType==="image"?"Generate image":"Generate video"}</button></div>
          </div>
        </div>}
      </main>
    </section>
  );
}
