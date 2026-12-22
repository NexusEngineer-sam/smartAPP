"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { ArrowLeft, CheckCircle2, Clock3, Film, ImagePlus, LoaderCircle, LockKeyhole, RefreshCw, Sparkles, Trash2, WandSparkles, XCircle } from "lucide-react";
import { useRouter } from "next/navigation";

type StudioStatus = {
  imageEnabled: boolean;
  videoEnabled: boolean;
  storageConfigured: boolean;
  moderationApproved: boolean;
  spendGuardApproved: boolean;
  workerAuthConfigured: boolean;
  limits: { imagesPerDay: number; videosPerDay: number };
};
type Job = {
  id: string;
  type: "IMAGE" | "VIDEO";
  status: string;
  progress: number;
  safeErrorMessage?: string | null;
  createdAt: string;
};
type Asset = {
  id: string;
  mimeType: string;
  sizeBytes: string;
  width: number | null;
  height: number | null;
  createdAt: string;
  url: string;
};

const terminal = ["SUCCEEDED", "FAILED", "CANCELLED", "EXPIRED"];

export default function CreativeStudio() {
  const router = useRouter();
  const [status, setStatus] = useState<StudioStatus | null>(null);
  const [mode, setMode] = useState<"IMAGE" | "VIDEO">("IMAGE");
  const [prompt, setPrompt] = useState("");
  const [negativePrompt, setNegativePrompt] = useState("");
  const [size, setSize] = useState("1024");
  const [videoLength, setVideoLength] = useState("3");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [activeJob, setActiveJob] = useState<Job | null>(null);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [assets, setAssets] = useState<Asset[]>([]);

  const loadJobs = useCallback(async () => {
    const response = await fetch("/api/creative/jobs", { cache: "no-store" });
    if (response.status === 401) { router.replace("/login"); return; }
    if (response.ok) {
      const data = await response.json();
      setJobs(data.jobs || []);
    }
  }, [router]);

  const loadAssets = useCallback(async () => {
    const response = await fetch("/api/creative/library", { cache: "no-store" });
    if (response.ok) {
      const data = await response.json();
      setAssets(data.items || []);
    }
  }, []);

  const loadStatus = useCallback(async () => {
    const response = await fetch("/api/creative/status", { cache: "no-store" });
    if (response.status === 401) { router.replace("/login"); return; }
    if (response.ok) setStatus(await response.json());
  }, [router]);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        await Promise.all([loadStatus(), loadJobs()]);
        if (mounted) await loadAssets();
      } catch {
        if (mounted) setError("Imeshindikana kuwasiliana na NEXUS Creative Service.");
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => { mounted = false; };
  }, [loadAssets, loadJobs, loadStatus]);

  useEffect(() => {
    if (!activeJob || terminal.includes(activeJob.status)) return;
    const timer = window.setInterval(async () => {
      try {
        const response = await fetch(`/api/creative/jobs/${activeJob.id}`, { cache: "no-store" });
        if (!response.ok) return;
        const data = await response.json();
        const next = data.job as Job;
        setActiveJob(next);
        if (terminal.includes(next.status)) {
          await Promise.all([loadJobs(), loadAssets()]);
        }
      } catch {
        // Keep the last known job state; the next poll can recover.
      }
    }, 3500);
    return () => window.clearInterval(timer);
  }, [activeJob, loadAssets, loadJobs]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    setNotice("");
    if (!status || (mode === "IMAGE" ? !status.imageEnabled : !status.videoEnabled)) {
      setError("Huduma hii bado haijawezeshwa kwenye GPU workers.");
      return;
    }
    if (prompt.trim().length < 3) {
      setError("Andika maelezo ya picha au video unayotaka.");
      return;
    }
    setBusy(true);
    try {
      const payload = mode === "IMAGE"
        ? { prompt: prompt.trim(), negativePrompt: negativePrompt.trim() || undefined, width: Number(size), height: Number(size), steps: 4 }
        : { prompt: prompt.trim(), negativePrompt: negativePrompt.trim() || undefined, durationSeconds: Number(videoLength), resolution: "480p" };
      const response = await fetch(mode === "IMAGE" ? "/api/creative/image" : "/api/creative/video", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Idempotency-Key": crypto.randomUUID() },
        body: JSON.stringify(payload),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Ombi halijatumwa.");
      setActiveJob(data.job);
      setNotice("Ombi limepokelewa na kuhifadhiwa kwenye foleni.");
      setPrompt("");
      await loadJobs();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Imeshindikana kutuma ombi.");
    } finally {
      setBusy(false);
    }
  }

  async function cancelJob() {
    if (!activeJob) return;
    const response = await fetch(`/api/creative/jobs/${activeJob.id}`, { method: "DELETE" });
    const data = await response.json().catch(() => ({}));
    if (response.ok) {
      setActiveJob({ ...activeJob, status: "CANCELLED" });
      await loadJobs();
    } else {
      setError(data.error || "Kazi haikuweza kughairiwa.");
    }
  }

  async function deleteAsset(assetId: string) {
    if (!window.confirm("Unataka kufuta media hii kabisa?")) return;
    const response = await fetch(`/api/creative/library/${assetId}`, { method: "DELETE" });
    if (response.ok) await loadAssets();
    else setError("Imeshindikana kufuta media hii.");
  }

  const enabled = mode === "IMAGE" ? status?.imageEnabled : status?.videoEnabled;

  return <main className="creative-studio-page">
    <header className="creative-studio-header">
      <button type="button" className="creative-back" onClick={() => router.push("/")}><ArrowLeft size={18}/> Campus OS</button>
      <span className="creative-brand"><span><WandSparkles size={18}/></span> NEXUS-1</span>
      <span className="creative-private"><LockKeyhole size={13}/> PRIVATE WORKSPACE</span>
    </header>

    <section className="creative-hero">
      <div className="creative-hero-copy">
        <span className="creative-eyebrow"><Sparkles size={14}/> NEXUS CREATIVE INTELLIGENCE</span>
        <h1>Imagine it.<br/><em>NEXUS builds it.</em></h1>
        <p>Studio ya kutengeneza picha na video kwa kutumia NEXUS-managed AI models.</p>
      </div>
      <div className="creative-orbit" aria-hidden="true"><div className="creative-orbit-core"><WandSparkles size={38}/></div><i/><b/><span/></div>
    </section>

    <section className="creative-workspace">
      <div className="creative-studio-tabs" role="tablist" aria-label="Generation type">
        <button type="button" role="tab" aria-selected={mode === "IMAGE"} className={mode === "IMAGE" ? "selected" : ""} onClick={() => setMode("IMAGE")}><ImagePlus size={17}/> Image Studio</button>
        <button type="button" role="tab" aria-selected={mode === "VIDEO"} className={mode === "VIDEO" ? "selected" : ""} onClick={() => setMode("VIDEO")}><Film size={17}/> Video Studio <small>Preview</small></button>
      </div>

      <div className="creative-workspace-grid">
        <form className="creative-prompt-panel" onSubmit={submit}>
          <div className="creative-panel-heading"><div><span className="creative-eyebrow">CREATE WITH NEXUS-1</span><h2>{mode === "IMAGE" ? "Image generation" : "Video generation"}</h2></div><span className="creative-beta">PRIVATE BETA</span></div>
          <label className="creative-field-label" htmlFor="creative-prompt">Describe what you want to create</label>
          <textarea id="creative-prompt" value={prompt} onChange={e => setPrompt(e.target.value)} maxLength={2000} rows={5} placeholder={mode === "IMAGE" ? "A cinematic view of Mount Kilimanjaro at sunrise, ultra-detailed..." : "A cinematic drone shot moving slowly over a modern university campus..."}/>
          <div className="creative-prompt-meta"><span>Be clear and descriptive for better results.</span><span>{prompt.length}/2000</span></div>
          <label className="creative-field-label" htmlFor="creative-negative">Negative prompt <span>Optional</span></label>
          <input id="creative-negative" value={negativePrompt} onChange={e => setNegativePrompt(e.target.value)} maxLength={1000} placeholder="What should be avoided?"/>
          {mode === "IMAGE" ? <label className="creative-field-label" htmlFor="creative-size">Image resolution</label> : <label className="creative-field-label" htmlFor="creative-length">Video duration</label>}
          {mode === "IMAGE"
            ? <select id="creative-size" value={size} onChange={e => setSize(e.target.value)}><option value="1024">1024 × 1024 · High</option><option value="768">768 × 768 · Balanced</option><option value="512">512 × 512 · Fast</option></select>
            : <select id="creative-length" value={videoLength} onChange={e => setVideoLength(e.target.value)}><option value="3">3 seconds</option><option value="5">5 seconds</option></select>}
          {error && <p className="creative-message error" role="alert"><XCircle size={16}/>{error}</p>}
          {notice && <p className="creative-message success" role="status"><CheckCircle2 size={16}/>{notice}</p>}
          <button type="submit" className="creative-generate-button" disabled={busy || loading || !enabled}>
            {busy ? <LoaderCircle className="spin" size={18}/> : <Sparkles size={18}/>}
            {busy ? "Submitting..." : enabled ? "Generate with NEXUS-1" : "Coming soon — GPU not enabled"}
          </button>
          <p className="creative-disclaimer"><LockKeyhole size={13}/> Your prompts and generated files are private to your account. GPU availability is verified separately.</p>
        </form>

        <aside className="creative-status-panel">
          <div className="creative-panel-heading"><div><span className="creative-eyebrow">SYSTEM STATUS</span><h2>Generation engine</h2></div><span className="creative-status-dot"/></div>
          {loading ? <div className="creative-loading"><LoaderCircle className="spin" size={20}/> Checking service...</div> : <>
            <div className="creative-engine-row"><span className="creative-engine-icon"><ImagePlus size={18}/></span><div><b>Image engine</b><small>{status?.imageEnabled ? "Submission enabled" : "Not enabled yet"}</small></div><span className={status?.imageEnabled ? "state-ready" : "state-pending"}>{status?.imageEnabled ? "OPEN" : "GATED"}</span></div>
            <div className="creative-engine-row"><span className="creative-engine-icon"><Film size={18}/></span><div><b>Video engine</b><small>{status?.videoEnabled ? "Enabled on server" : "Runtime under development"}</small></div><span className={status?.videoEnabled ? "state-ready" : "state-pending"}>{status?.videoEnabled ? "READY" : "PENDING"}</span></div>
            <div className="creative-engine-row"><span className="creative-engine-icon"><LockKeyhole size={18}/></span><div><b>Private media storage</b><small>{status?.storageConfigured ? "R2 credentials detected" : "Storage not configured"}</small></div><span className={status?.storageConfigured ? "state-ready" : "state-pending"}>{status?.storageConfigured ? "SET" : "PENDING"}</span></div>
            <div className="creative-engine-row"><span className="creative-engine-icon"><LockKeyhole size={18}/></span><div><b>Safety moderation</b><small>{status?.moderationApproved ? "Approved moderation is configured" : "Moderation gate is still closed"}</small></div><span className={status?.moderationApproved ? "state-ready" : "state-pending"}>{status?.moderationApproved ? "SET" : "PENDING"}</span></div>
            <div className="creative-engine-row"><span className="creative-engine-icon"><LockKeyhole size={18}/></span><div><b>Global spend protection</b><small>{status?.spendGuardApproved ? "Spend guard approved" : "Emergency budget guard not ready"}</small></div><span className={status?.spendGuardApproved ? "state-ready" : "state-pending"}>{status?.spendGuardApproved ? "SET" : "PENDING"}</span></div>
          </>}
          {!status?.imageEnabled && <div className="creative-coming-card"><Sparkles size={20}/><b>NEXUS-1 is being prepared</b><p>GPU worker, approved model checkpoint, prompt/output moderation and safety checks must pass before image generation opens to students.</p></div>}
          <div className="creative-limit-note"><b>Starter limits</b><span>{status?.limits.imagesPerDay ?? 3} images · {status?.limits.videosPerDay ?? 1} videos per day once enabled</span></div>
        </aside>
      </div>
    </section>

    {activeJob && <section className="creative-job-card">
      <div><span className="creative-eyebrow">LATEST GENERATION JOB</span><h3>{activeJob.type} · {activeJob.status.replaceAll("_", " ")}</h3><small>Job ID: {activeJob.id}</small></div>
      <div className="creative-job-progress"><div><span style={{ width: activeJob.progress + "%" }}/></div><b>{activeJob.progress}%</b></div>
      {!terminal.includes(activeJob.status) && activeJob.status === "QUEUED" && <button type="button" onClick={() => void cancelJob()}><XCircle size={15}/> Cancel</button>}
      {activeJob.safeErrorMessage && <p className="creative-message error">{activeJob.safeErrorMessage}</p>}
    </section>}

    <section className="creative-library-section">
      <div className="creative-library-heading"><div><span className="creative-eyebrow">YOUR OUTPUTS</span><h2>Creative Library</h2><p>Generated media saved privately to your account.</p></div><button type="button" onClick={() => void Promise.all([loadJobs(), loadAssets()])}><RefreshCw size={15}/> Refresh</button></div>
      {assets.length === 0 ? <div className="creative-empty-library"><ImagePlus size={26}/><b>Your creative space is ready</b><span>Images and videos you generate will appear here.</span></div> : <div className="creative-assets-grid">{assets.map(asset=><article className="creative-asset" key={asset.id}><img src={asset.url} alt="NEXUS generated media" loading="lazy"/><div><span>{asset.mimeType}</span><button type="button" aria-label="Delete generated media" onClick={() => void deleteAsset(asset.id)}><Trash2 size={15}/></button></div></article>)}</div>}
    </section>

    <section className="creative-history">
      <div className="creative-library-heading"><div><span className="creative-eyebrow">ACTIVITY</span><h2>Recent jobs</h2></div><Clock3 size={18}/></div>
      {jobs.length === 0 ? <p className="creative-history-empty">No generation jobs yet.</p> : jobs.slice(0,8).map(job=><div className="creative-history-row" key={job.id}><span>{job.type === "IMAGE" ? <ImagePlus size={16}/> : <Film size={16}/>}</span><b>{job.type}</b><small>{new Date(job.createdAt).toLocaleString()}</small><strong>{job.status.replaceAll("_", " ")}</strong></div>)}
    </section>
    <footer className="creative-footer">NEXUS-1 · INDEPENDENT CREATIVE INFRASTRUCTURE · POWERED BY NEXUS</footer>
  </main>;
}
