"use client";

import { useState } from "react";
import { Download, FolderDown, AlertCircle, LoaderCircle, ShieldCheck } from "lucide-react";
import WhatsAppStatusSaver from "@/components/whatsapp-status-saver";

export default function NexusMediaHub() {
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  async function downloadDirectMedia() {
    setNotice(""); setError("");
    let parsed: URL;
    try { parsed = new URL(url.trim()); } catch { setError("Weka kiungo sahihi cha HTTPS."); return; }
    if (parsed.protocol !== "https:") { setError("Kwa usalama, tumia kiungo cha HTTPS pekee."); return; }
    setBusy(true);
    try {
      const response = await fetch(parsed.toString(), { mode: "cors" });
      if (!response.ok) throw new Error("Chanzo hakikuruhusu kupakua faili hili.");
      const type = response.headers.get("content-type") || "";
      if (!(type.startsWith("image/") || type.startsWith("video/") || type.startsWith("audio/") || type === "application/octet-stream")) {
        throw new Error("Kiungo hiki si faili ya moja kwa moja ya picha, video au sauti. Tumia direct media URL inayoruhusiwa.");
      }
      const blob = await response.blob();
      if (!blob.size) throw new Error("Faili halina data.");
      const disposition = response.headers.get("content-disposition") || "";
      const match = disposition.match(/filename\\*?=(?:UTF-8''|\")?([^\";]+)/i);
      const fallback = parsed.pathname.split("/").filter(Boolean).pop() || "nexus-media";
      const filename = (match?.[1] ? decodeURIComponent(match[1].replace(/\"/g, "")) : fallback).replace(/[\\\\/:*?\"<>|]/g, "_");
      const objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = objectUrl; anchor.download = filename; document.body.appendChild(anchor); anchor.click(); anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 30000);
      setNotice("Upakuaji umeanzishwa: " + filename);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Imeshindikana kupakua. Chanzo kinaweza kuzuia browser access (CORS).");
    } finally { setBusy(false); }
  }

  return <main style={{ display: "grid", gap: 18 }}>
    <WhatsAppStatusSaver />
    <section style={{ border: "1px solid #dbe5f2", borderRadius: 16, background: "#fff", padding: 18, color: "#172033" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
        <span style={{ background: "#eaf2ff", borderRadius: 10, padding: 9, color: "#1877f2" }}><FolderDown size={20}/></span>
        <div><h3 style={{ margin: 0, fontSize: 18 }}>Online Downloader</h3><p style={{ margin: "3px 0 0", color: "#64748b", fontSize: 12 }}>Direct public media links only</p></div>
      </div>
      <label htmlFor="nexus-media-url" style={{ display: "block", margin: "17px 0 7px", fontSize: 12, fontWeight: 700 }}>Media URL</label>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <input id="nexus-media-url" type="url" value={url} onChange={e => setUrl(e.target.value)} placeholder="https://example.com/video.mp4" style={{ flex: "1 1 220px", minWidth: 0, border: "1px solid #cbd5e1", borderRadius: 10, padding: "12px", fontSize: 13, color: "#172033" }}/>
        <button type="button" disabled={busy || !url.trim()} onClick={() => void downloadDirectMedia()} style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 8, border: 0, borderRadius: 10, padding: "0 16px", minHeight: 43, background: "#1877f2", color: "#fff", fontWeight: 800, cursor: "pointer", opacity: busy || !url.trim() ? .6 : 1 }}>
          {busy ? <LoaderCircle size={16}/> : <Download size={16}/>} {busy ? "Inapakua…" : "Download"}
        </button>
      </div>
      {notice && <p role="status" style={{ color: "#087443", fontSize: 12, marginBottom: 0 }}>{notice}</p>}
      {error && <p role="alert" style={{ display: "flex", gap: 6, alignItems: "flex-start", color: "#b42318", fontSize: 12 }}><AlertCircle size={15}/>{error}</p>}
      <p style={{ display: "flex", gap: 7, alignItems: "flex-start", margin: "13px 0 0", color: "#64748b", fontSize: 11, lineHeight: 1.6 }}><ShieldCheck size={15} style={{ flexShrink: 0 }}/> Hii inapakua direct media URL tu pale chanzo kinaruhusu browser access. Viungo vya kurasa za YouTube, TikTok, Instagram au Facebook haviwezi kugeuzwa kuwa faili moja kwa moja bila huduma rasmi inayoruhusiwa na jukwaa husika.</p>
    </section>
  </main>;
}
