"use client";

import { useState } from "react";
import { Download, Link2, ShieldCheck, Youtube, Instagram, Facebook, Music2, FolderDown, AlertCircle, LoaderCircle } from "lucide-react";
import WhatsAppStatusSaver from "@/components/whatsapp-status-saver";

const platforms = [
  { name: "YouTube", detail: "Public links and permitted downloads", icon: Youtube },
  { name: "TikTok", detail: "Public media where download is enabled", icon: Music2 },
  { name: "Instagram", detail: "Media shared with download permission", icon: Instagram },
  { name: "Facebook", detail: "Public media with an available download link", icon: Facebook },
];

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
      const match = disposition.match(/filename\*?=(?:UTF-8''|")?([^";]+)/i);
      const fallback = parsed.pathname.split("/").filter(Boolean).pop() || "nexus-media";
      const filename = (match?.[1] ? decodeURIComponent(match[1].replace(/"/g, "")) : fallback).replace(/[\\/:*?"<>|]/g, "_");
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
    <section style={{ borderRadius: 20, padding: 22, color: "#fff", background: "linear-gradient(120deg,#10264d,#1877f2 68%,#46a6ff)", boxShadow: "0 12px 32px #1877f233" }}>
      <div style={{ fontSize: 10, letterSpacing: 2, fontWeight: 800, opacity: .8 }}>NEXUS · PERSONAL MEDIA WORKSPACE</div>
      <h2 style={{ margin: "8px 0 5px", fontSize: 26 }}>Media Hub</h2>
      <p style={{ margin: 0, opacity: .88, fontSize: 13 }}>Save, organize and access your permitted media in one place.</p>
      <div style={{ display: "flex", gap: 9, flexWrap: "wrap", marginTop: 18 }}>
        <span style={{ background: "#ffffff20", borderRadius: 30, padding: "7px 11px", fontSize: 11 }}>Status Saver</span>
        <span style={{ background: "#ffffff20", borderRadius: 30, padding: "7px 11px", fontSize: 11 }}>Online Downloader</span>
        <span style={{ background: "#ffffff20", borderRadius: 30, padding: "7px 11px", fontSize: 11 }}>Media Library</span>
      </div>
    </section>

    <section style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(145px,1fr))", gap: 10 }}>
      {platforms.map(p => <article key={p.name} style={{ border: "1px solid #e2e8f0", borderRadius: 14, background: "#fff", padding: 14, color: "#172033" }}>
        <p.icon size={22} color="#1877f2" />
        <b style={{ display: "block", marginTop: 9, fontSize: 14 }}>{p.name}</b>
        <span style={{ display: "block", color: "#64748b", fontSize: 11, lineHeight: 1.5, marginTop: 4 }}>{p.detail}</span>
      </article>)}
    </section>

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

    <WhatsAppStatusSaver />
    <section style={{ border: "1px solid #dbe5f2", borderRadius: 14, background: "#f8fbff", padding: 14, color: "#475569", fontSize: 12, lineHeight: 1.6 }}>
      <b style={{ display: "flex", gap: 7, alignItems: "center", color: "#172033" }}><Link2 size={15}/> Platform integration note</b>
      Kwa WhatsApp Business na Messenger, tumia Share → NEXUS au chagua media kupitia ruhusa ya Android. Ufuatiliaji wa background wa status mpya unahitaji Android native integration; PWA ya sasa haiwezi kusoma folders za apps moja kwa moja.
    </section>
  </main>;
}
