"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import SamBotPlanner from "./sam-bot-planner";
import {
  ArrowDown, ArrowUp, Bot, Check, ChevronDown, Copy, FileImage, Film,
  LoaderCircle, Menu, MessageSquarePlus, MoreHorizontal, Pencil, Plus,
  Search, Send, Sparkles, Square, Trash2, WandSparkles, X
} from "lucide-react";

type Message = { role: "user" | "assistant"; content: string };
type Conversation = { id: string; title: string; updatedAt: string; createdAt: string };
type CreativeType = "image" | "video";
type SavedMemory = { id: string; category: string; content: string; createdAt: string; updatedAt: string };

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
        .sam-workspace{--sam-blue:#1769e8;--sam-ink:#202b3b;--sam-muted:#8490a0;display:flex;width:100%;height:calc(100dvh - 150px);min-height:590px;max-height:1000px;overflow:hidden;background:#fff;border:1px solid #e8edf3;border-radius:18px;color:var(--sam-ink);box-shadow:0 8px 30px rgba(24,44,75,.045)}
        .sam-side{width:270px;flex:0 0 270px;display:flex;flex-direction:column;background:#f8fafc;border-right:1px solid #edf0f4;padding:14px 12px;min-height:0}
        .sam-brand{display:flex;align-items:center;gap:10px;padding:7px 8px 17px;font-weight:800;letter-spacing:-.03em}
        .sam-brand-mark{width:34px;height:34px;border-radius:11px;background:linear-gradient(145deg,#287eff,#3158d8);display:grid;place-items:center;color:#fff}
        .sam-new{width:100%;height:42px;display:flex;align-items:center;gap:10px;padding:0 12px;border:1px solid #e2e7ee;border-radius:11px;background:#fff;color:#28374a;font-size:13px;font-weight:700;cursor:pointer;transition:.18s}
        .sam-new:hover{border-color:#a9c8f8;background:#f7fbff}
        .sam-history-label{font-size:10px;font-weight:800;color:#9aa4b2;letter-spacing:.12em;padding:22px 8px 8px}
        .sam-search{height:36px;display:flex;align-items:center;gap:8px;padding:0 10px;border:1px solid #e7ebf0;border-radius:9px;background:#fff;color:#8c97a6}
        .sam-search input{width:100%;border:0;outline:0;background:transparent;font-size:12px;color:#27364a}
        .sam-history-list{overflow-y:auto;flex:1;min-height:0;padding-top:8px}
        .sam-history-item{width:100%;display:flex;align-items:center;gap:7px;padding:9px 8px;border:0;border-radius:9px;background:transparent;color:#526074;text-align:left;font-size:12px;cursor:pointer}
        .sam-history-item:hover,.sam-history-item.active{background:#eaf2ff;color:#155fcf}
        .sam-history-item span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1}
        .sam-history-item button{border:0;background:transparent;color:#94a0af;padding:3px;cursor:pointer;opacity:.65}
        .sam-history-item button:hover{color:#d33}
        .sam-side-foot{border-top:1px solid #e9edf2;padding:12px 6px 2px;color:#8490a0;font-size:10px;line-height:1.6}
        .sam-main{display:flex;flex:1;min-width:0;flex-direction:column;position:relative;background:#fff}
        .sam-top{height:58px;flex:0 0 58px;border-bottom:1px solid #eff2f5;display:flex;align-items:center;justify-content:space-between;padding:0 22px}
        .sam-top-left{display:flex;align-items:center;gap:10px;font-size:14px;font-weight:750}
        .sam-top-sub{font-size:10px;color:#98a2b0;font-weight:500;margin-left:3px}
        .sam-top-actions{display:flex;align-items:center;gap:8px}
        .sam-icon-btn{width:35px;height:35px;border:1px solid #e9edf2;border-radius:10px;background:#fff;color:#647286;display:grid;place-items:center;cursor:pointer}
        .sam-icon-btn:hover{background:#f5f8fc;color:#1769e8}
        .sam-online{font-size:10px;color:#19865a;background:#edf9f2;border-radius:20px;padding:6px 10px;font-weight:700}
        .sam-scroll{flex:1;min-height:0;overflow-y:auto;padding:30px 22px 24px;scroll-behavior:smooth}
        .sam-content{max-width:790px;margin:0 auto;width:100%}
        .sam-welcome{max-width:650px;margin:9vh auto 30px;text-align:center}
        .sam-orb{width:58px;height:58px;margin:0 auto 20px;border-radius:19px;display:grid;place-items:center;color:#fff;background:linear-gradient(145deg,#287eff,#4359d7);box-shadow:0 10px 25px #2a6fe52a}
        .sam-welcome h2{font-size:28px;letter-spacing:-.045em;margin:0 0 9px;font-weight:760;color:#202b3b}
        .sam-welcome p{font-size:13px;line-height:1.75;color:#8792a1;margin:0 auto;max-width:490px}
        .sam-suggestions{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px;margin:27px auto 0;text-align:left}
        .sam-suggestion{display:flex;align-items:flex-start;gap:11px;padding:13px;border:1px solid #e9edf2;border-radius:12px;background:#fff;text-align:left;cursor:pointer;color:#314158;transition:.18s}
        .sam-suggestion:hover{border-color:#b9d1f7;background:#f9fbff;transform:translateY(-1px)}
        .sam-suggestion b{font-size:12px;display:block;margin:1px 0 4px}
        .sam-suggestion small{font-size:10px;line-height:1.5;color:#8792a1;display:block}
        .sam-suggestion i{font-style:normal;flex:0 0 29px;width:29px;height:29px;border-radius:9px;background:#edf4ff;color:#1769e8;display:grid;place-items:center;font-weight:800}
        .sam-message{display:flex;gap:13px;margin:0 auto 27px;max-width:790px;align-items:flex-start}
        .sam-message.user{flex-direction:row-reverse}
        .sam-avatar{width:31px;height:31px;flex:0 0 31px;border-radius:10px;display:grid;place-items:center;background:#edf4ff;color:#1769e8}
        .sam-message.user .sam-avatar{background:#1769e8;color:#fff}
        .sam-message-body{min-width:0;max-width:calc(100% - 45px)}
        .sam-message.user .sam-message-body{text-align:right}
        .sam-message-name{font-size:10px;color:#8994a3;font-weight:750;margin:1px 0 6px}
        .sam-message-text{font-size:14px;line-height:1.8;white-space:pre-wrap;overflow-wrap:anywhere;color:#27364a}
        .sam-message.user .sam-message-text{display:inline-block;text-align:left;padding:10px 14px;background:#1769e8;color:#fff;border-radius:16px 5px 16px 16px}
        .sam-message-actions{display:flex;gap:8px;margin-top:7px}
        .sam-message-actions button{display:inline-flex;align-items:center;gap:5px;border:0;background:transparent;color:#9aa4b0;font-size:10px;padding:3px;cursor:pointer}
        .sam-thinking{display:flex;align-items:center;gap:9px;margin:0 0 20px 44px;color:#8b96a5;font-size:11px}
        .sam-error{max-width:790px;margin:0 auto 12px;padding:10px 12px;border-radius:10px;background:#fff5f3;border:1px solid #ffded8;color:#a53b32;font-size:11px}
        .sam-composer-wrap{padding:12px 20px 13px;background:#fff}
        .sam-composer{max-width:790px;margin:0 auto;border:1px solid #dfe5ed;border-radius:17px;background:#fff;box-shadow:0 5px 18px rgba(31,52,82,.06);padding:10px 11px 8px;transition:border-color .2s,box-shadow .2s}
        .sam-composer:focus-within{border-color:#9fc1f5;box-shadow:0 0 0 3px #1769e80c,0 5px 18px rgba(31,52,82,.06)}
        .sam-composer textarea{display:block;width:100%;min-height:32px;max-height:140px;resize:vertical;border:0;outline:0;background:transparent;padding:5px 4px;color:#25354a;font:inherit;font-size:14px;line-height:1.6}
        .sam-composer textarea::placeholder{color:#a1aab6}
        .sam-composer-bottom{display:flex;align-items:center;justify-content:space-between;gap:10px;padding-top:5px}
        .sam-tool-row{display:flex;gap:5px}
        .sam-tool{height:32px;display:flex;align-items:center;gap:6px;padding:0 9px;border:0;border-radius:8px;background:transparent;color:#758296;font-size:10px;font-weight:650;cursor:pointer}
        .sam-tool:hover{background:#f3f7fc;color:#1769e8}
        .sam-send{width:35px;height:35px;border:0;border-radius:11px;background:#1769e8;color:#fff;display:grid;place-items:center;cursor:pointer}
        .sam-send:disabled{opacity:.35;cursor:not-allowed}
        .sam-send.stop{background:#27364a}
        .sam-disclaimer{text-align:center;font-size:9px;color:#a0a9b5;padding-top:8px}
        .sam-modal-backdrop{position:absolute;inset:0;z-index:5;background:#15243a55;display:grid;place-items:center;padding:18px}
        .sam-modal{width:min(440px,100%);background:#fff;border-radius:17px;padding:20px;box-shadow:0 24px 70px #14243a33}
        .sam-modal h3{margin:0 0 6px;font-size:18px}
        .sam-modal p{font-size:12px;color:#7f8a99;line-height:1.6}
        .sam-modal textarea{width:100%;min-height:110px;resize:vertical;border:1px solid #e0e6ef;border-radius:11px;padding:11px;font:inherit;font-size:13px;outline:0}
        .sam-modal textarea:focus{border-color:#8cb6f4}
        .sam-modal-actions{display:flex;justify-content:flex-end;gap:8px;margin-top:14px}
        .sam-primary{border:0;border-radius:10px;padding:10px 14px;background:#1769e8;color:#fff;font-size:12px;font-weight:750;cursor:pointer}
        .sam-secondary{border:1px solid #e2e7ee;border-radius:10px;padding:10px 14px;background:#fff;color:#58677a;font-size:12px;cursor:pointer}
        .sam-creative-tabs{display:flex;gap:6px;padding:4px;background:#f2f5f9;border-radius:10px;margin:15px 0}
        .sam-creative-tabs button{flex:1;border:0;border-radius:8px;padding:9px;background:transparent;color:#718094;font-size:12px;font-weight:700}
        .sam-creative-tabs button.active{background:#fff;color:#1769e8;box-shadow:0 1px 4px #17243a12}
        .sam-status-note{margin-top:12px;padding:10px;border-radius:9px;background:#f5f8fc;color:#67768a;font-size:11px;line-height:1.55}
        @media(max-width:760px){
          .sam-workspace{height:calc(100dvh - 140px);min-height:520px;border-radius:13px}
          .sam-side{position:absolute;z-index:8;inset:0 auto 0 0;width:min(300px,86vw);box-shadow:18px 0 45px #17243a22;transform:translateX(-105%);transition:transform .22s ease}
          .sam-side.open{transform:translateX(0)}
          .sam-top{padding:0 12px}
          .sam-top-sub{display:none}
          .sam-scroll{padding:22px 14px 18px}
          .sam-welcome{margin:7vh auto 25px}
          .sam-welcome h2{font-size:24px}
          .sam-suggestions{gap:7px}
          .sam-suggestion{padding:10px;gap:8px}
          .sam-message{gap:9px;margin-bottom:22px}
          .sam-message-text{font-size:13px}
          .sam-composer-wrap{padding:9px 9px calc(9px + env(safe-area-inset-bottom))}
          .sam-tool{padding:0 7px}
          .sam-tool span{display:none}
        }
        @media(max-width:390px){.sam-suggestions{grid-template-columns:1fr}.sam-online{display:none}.sam-top{height:52px;flex-basis:52px}}
        @media(prefers-reduced-motion:reduce){.sam-workspace *{scroll-behavior:auto!important;transition:none!important;animation:none!important}}

        /* Responsive layout repair: keep welcome content, chat history and composer in separate flex regions. */
        .sam-workspace,.sam-workspace *{box-sizing:border-box}
        .sam-workspace{height:min( calc(100dvh - 180px), 900px );min-height:0;max-height:none;overflow:hidden}
        .sam-main{height:100%;min-height:0;overflow:hidden}
        .sam-scroll{flex:1 1 0;min-height:0;display:flex;overflow-x:hidden;overflow-y:auto;overscroll-behavior:contain}
        .sam-content{width:100%;max-width:790px;min-height:100%;flex:1 0 auto;display:flex;flex-direction:column;justify-content:center}
        .sam-welcome{width:100%;max-width:650px;margin:0 auto;padding:24px 0;text-align:center}
        .sam-orb{position:relative;z-index:0;margin:0 auto 16px;flex:0 0 58px}
        .sam-welcome h2{position:relative;margin:0 0 10px;line-height:1.2;overflow-wrap:normal}
        .sam-welcome p{position:relative;max-width:490px;margin:0 auto;line-height:1.7;overflow-wrap:break-word}
        .sam-suggestions{width:100%;max-width:560px;margin:22px auto 0;grid-template-columns:repeat(2,minmax(0,1fr));align-items:stretch}
        .sam-suggestion{min-width:0;height:100%;overflow:hidden}
        .sam-suggestion span{display:block;min-width:0;overflow-wrap:break-word}
        .sam-suggestion b,.sam-suggestion small{overflow-wrap:break-word;word-break:normal}
        .sam-composer-wrap{flex:0 0 auto;min-width:0;padding-bottom:max(12px,env(safe-area-inset-bottom))}
        .sam-composer{width:100%;min-width:0}
        .sam-composer textarea{box-sizing:border-box;width:100%;min-width:0;resize:none;overflow-x:hidden;overflow-y:auto;white-space:pre-wrap;overflow-wrap:break-word;word-break:normal;line-height:1.65}
        .sam-message{width:100%;min-width:0}
        .sam-message-body{flex:1 1 0;width:0;min-width:0;max-width:calc(100% - 45px)}
        .sam-message-text{display:block;max-width:100%;white-space:pre-wrap;overflow-wrap:break-word;word-break:normal;hyphens:manual;line-height:1.75}
        .sam-message.user .sam-message-text{display:inline-block;max-width:100%;white-space:pre-wrap;overflow-wrap:break-word;word-break:normal}
        @media(max-width:760px){
          .sam-workspace{height:calc(100dvh - 185px);min-height:0;max-height:none;border-radius:13px}
          .sam-top{flex:0 0 52px;height:52px;min-width:0;padding:0 10px}
          .sam-top-left{min-width:0;gap:8px}
          .sam-top-actions{gap:5px}
          .sam-icon-btn{flex:0 0 33px;width:33px;height:33px}
          .sam-scroll{padding:12px 12px 16px}
          .sam-content{justify-content:flex-start}
          .sam-welcome{margin:0 auto;padding:18px 0 22px}
          .sam-orb{width:54px;height:54px;flex-basis:54px;margin-bottom:13px}
          .sam-welcome h2{font-size:clamp(21px,6vw,25px);line-height:1.2;margin-bottom:9px}
          .sam-welcome p{font-size:13px;line-height:1.65;padding:0 5px}
          .sam-suggestions{margin-top:18px;gap:8px}
          .sam-suggestion{padding:10px;gap:8px}
          .sam-suggestion b{font-size:12px;line-height:1.35}
          .sam-suggestion small{font-size:11px;line-height:1.45}
          .sam-message{gap:9px;margin-bottom:18px}
          .sam-message-body{max-width:calc(100% - 40px)}
          .sam-message-text{font-size:14px;line-height:1.7}
          .sam-composer-wrap{padding:8px 9px max(8px,env(safe-area-inset-bottom))}
          .sam-composer textarea{font-size:16px}
          .sam-disclaimer{font-size:9px;line-height:1.35;padding-top:6px}
          .sam-tool{padding:0 7px}
          .sam-tool span{display:none}
        }
        @media(max-width:420px){
          .sam-suggestions{grid-template-columns:1fr;max-width:100%}
          .sam-suggestion{min-height:66px}
          .sam-online{display:none}
        }
        /* SAM AI isolated responsive layout: prevent collisions and clipping on compact screens. */
        .sam-workspace{isolation:isolate;position:relative;min-width:0}
        .sam-workspace .sam-main{min-width:0;min-height:0}
        .sam-workspace .sam-scroll{min-width:0;overscroll-behavior-y:contain}
        .sam-workspace .sam-content{min-width:0}
        .sam-workspace .sam-welcome{display:flex;flex-direction:column;align-items:center;gap:0}
        .sam-workspace .sam-orb{position:static;z-index:auto;flex-shrink:0}
        .sam-workspace .sam-welcome h2{display:block;width:100%;max-width:100%;white-space:normal;overflow:visible;text-align:center}
        .sam-workspace .sam-welcome p{display:block;width:100%;white-space:normal;text-align:center}
        .sam-workspace .sam-suggestions{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));width:100%}
        .sam-workspace .sam-suggestion{display:flex;align-items:flex-start;min-width:0}
        .sam-workspace .sam-suggestion span{flex:1;min-width:0}
        .sam-workspace .sam-composer-wrap{position:relative;z-index:1;flex-shrink:0}
        .sam-workspace .sam-composer textarea{display:block;max-width:100%;white-space:pre-wrap;overflow-wrap:anywhere}
        @media(max-width:760px){
          .sam-workspace{height:calc(100dvh - 205px);min-height:390px;max-height:none}
          .sam-workspace .sam-scroll{padding:14px 12px 10px}
          .sam-workspace .sam-content{min-height:min-content;flex:0 0 auto}
          .sam-workspace .sam-welcome{padding:12px 0 18px}
          .sam-workspace .sam-orb{width:48px;height:48px;flex-basis:48px;border-radius:15px;margin:0 auto 14px}
          .sam-workspace .sam-welcome h2{font-size:clamp(20px,5.7vw,25px);line-height:1.25;margin:0 0 10px}
          .sam-workspace .sam-welcome p{font-size:13px;line-height:1.6;padding:0 8px}
          .sam-workspace .sam-suggestions{grid-template-columns:1fr;gap:8px;margin-top:16px}
          .sam-workspace .sam-suggestion{min-height:58px;padding:11px}
          .sam-workspace .sam-composer-wrap{padding:8px 9px max(8px,env(safe-area-inset-bottom))}
          .sam-workspace .sam-composer{margin:0 auto}
        }
        @media(max-height:650px) and (max-width:760px){
          .sam-workspace{height:calc(100dvh - 165px);min-height:330px}
          .sam-workspace .sam-welcome{padding:8px 0}
          .sam-workspace .sam-orb{width:40px;height:40px;flex-basis:40px;margin-bottom:8px}
          .sam-workspace .sam-suggestions{margin-top:10px}
        }
        @media(prefers-reduced-motion:reduce){.sam-workspace *{scroll-behavior:auto!important;transition:none!important;animation:none!important}}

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
          <div className="sam-top-actions"><span className="sam-online">● Private</span><SamBotPlanner /><button className="sam-icon-btn" title="SAM AI Memory" aria-label="SAM AI Memory" onClick={()=>void openMemory()}><Sparkles size={16}/></button><button className="sam-icon-btn" title="New chat" onClick={newChat}><Plus size={17}/></button><button className="sam-icon-btn" title="Create image or video" onClick={()=>{setCreativeOpen(true);setCreativeStatus("");}}><WandSparkles size={16}/></button></div>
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
                <div className="sam-message-body"><div className="sam-message-name">{message.role==="assistant"?"SAM AI":"You"}</div><div className="sam-message-text">{message.content}</div>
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
