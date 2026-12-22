"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, BadgeCheck, ExternalLink, RefreshCw, ShieldCheck, XCircle } from "lucide-react";

type Center = { id: string; name: string; countryCode: string; adminArea: string | null; district: string | null; agencyType: string; role: string };
type Report = { id: string; type: string; details: string; latitude: number | null; longitude: number | null; status: "UNVERIFIED" | "VERIFIED" | "REJECTED"; createdAt: string; reporterName: string; countryCode: string | null; adminArea: string | null; district: string | null };
type Metrics = { total: number; unverified: number; verified: number; rejected: number };

export default function ShieldCenterManagement() {
  const [centers, setCenters] = useState<Center[]>([]);
  const [centerId, setCenterId] = useState("");
  const [reports, setReports] = useState<Report[]>([]);
  const [metrics, setMetrics] = useState<Metrics>({ total: 0, unverified: 0, verified: 0, rejected: 0 });
  const [filter, setFilter] = useState<"ALL" | Report["status"]>("UNVERIFIED");
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async (selected = centerId) => {
    setError("");
    try {
      const response = await fetch("/api/shield/management" + (selected ? "?centerId=" + encodeURIComponent(selected) : ""), { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not load center workspace.");
      setCenters(data.centers ?? []);
      const active = selected || data.center?.id || data.centers?.[0]?.id || "";
      setCenterId(active);
      setReports(data.reports ?? []);
      setMetrics(data.metrics ?? { total: 0, unverified: 0, verified: 0, rejected: 0 });
    } catch (e) { setError(e instanceof Error ? e.message : "Workspace unavailable."); }
  }, [centerId]);

  useEffect(() => { void load(""); }, []);

  async function review(report: Report, status: "VERIFIED" | "REJECTED") {
    if (!centerId) return;
    setBusyId(report.id); setError(""); setNotice("");
    try {
      const response = await fetch("/api/shield/management", {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reportId: report.id, centerId, status }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Review failed.");
      setReports(current => current.map(item => item.id === report.id ? { ...item, status } : item));
      setMetrics(current => ({
        ...current,
        unverified: Math.max(0, current.unverified - (report.status === "UNVERIFIED" ? 1 : 0)),
        verified: current.verified + (status === "VERIFIED" && report.status !== "VERIFIED" ? 1 : status === "REJECTED" && report.status === "VERIFIED" ? -1 : 0),
        rejected: current.rejected + (status === "REJECTED" && report.status !== "REJECTED" ? 1 : status === "VERIFIED" && report.status === "REJECTED" ? -1 : 0),
      }));
      setNotice(status === "VERIFIED" ? "Taarifa imethibitishwa na kituo chako." : "Taarifa imekataliwa na kituo chako.");
    } catch (e) { setError(e instanceof Error ? e.message : "Review failed."); }
    finally { setBusyId(""); }
  }

  const visible = reports.filter(report => filter === "ALL" || report.status === filter);
  const current = centers.find(center => center.id === centerId);
  return <section className="admin-console" aria-labelledby="shield-center-title">
    <div className="card-heading">
      <div><span className="eyebrow">NEXUS SHIELD · LOCAL OPERATIONS</span><h2 id="shield-center-title">Your assigned safety center</h2><p>Only reports routed to your authorized center are visible here.</p></div>
      <button className="admin-refresh" type="button" onClick={() => void load()}><RefreshCw size={14}/> Refresh</button>
    </div>
    {error && <p className="form-error" role="alert">{error}</p>}
    {notice && <p className="success-message" role="status">{notice}</p>}
    {!centers.length ? <div className="empty-state"><ShieldCheck size={20}/> Huna kituo cha usalama ulichopewa bado. Wasiliana na msimamizi wa NEXUS Shield.</div> : <>
      {centers.length > 1 && <label className="shield-center-select">Management center<select value={centerId} onChange={e => { setCenterId(e.target.value); void load(e.target.value); }}>{centers.map(center => <option key={center.id} value={center.id}>{center.name} · {center.countryCode}</option>)}</select></label>}
      {current && <div className="admin-table-card"><b>{current.name}</b><p>{current.countryCode}{current.adminArea ? " · " + current.adminArea : " · National coverage"}{current.district ? " · " + current.district : ""} · {current.agencyType}</p><small>Access level: {current.role}</small></div>}
      <div className="admin-work-grid">
        {([["All reports", metrics.total, "ALL"], ["Awaiting review", metrics.unverified, "UNVERIFIED"], ["Verified", metrics.verified, "VERIFIED"], ["Rejected", metrics.rejected, "REJECTED"]] as const).map(([label,count,value]) => <button key={value} type="button" className={filter === value ? "admin-table-card active" : "admin-table-card"} onClick={() => setFilter(value)} aria-pressed={filter === value}><span className="eyebrow">{label}</span><strong style={{ display: "block", fontSize: 26, marginTop: 8 }}>{count}</strong></button>)}
      </div>
      <section className="admin-table-card"><div className="card-heading"><div><h3><ShieldCheck size={17}/> Local incident queue</h3><p>{visible.length} reports shown · newest first</p></div></div>
        {visible.map(report => <article className="admin-record" key={report.id}><div style={{ minWidth: 0, flex: 1 }}><b>{report.type}</b><p style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{report.details}</p><small>Reporter: {report.reporterName}</small><small>{[report.district,report.adminArea,report.countryCode].filter(Boolean).join(" · ") || "Location not resolved"}</small><small>{new Date(report.createdAt).toLocaleString()}</small><small className={report.status === "VERIFIED" ? "status-active" : "status-inactive"}>{report.status}</small>{report.latitude !== null && report.longitude !== null && <small><a href={`https://www.google.com/maps?q=${report.latitude},${report.longitude}`} target="_blank" rel="noreferrer">Open location <ExternalLink size={12}/></a></small>}</div><div className="record-actions">{report.status !== "VERIFIED" && <button className="table-action" type="button" disabled={busyId === report.id} onClick={() => void review(report,"VERIFIED")}><BadgeCheck size={13}/> Verify</button>}{report.status !== "REJECTED" && <button className="table-action danger-action" type="button" disabled={busyId === report.id} onClick={() => void review(report,"REJECTED")}><XCircle size={13}/> Reject</button>}</div></article>)}
        {!visible.length && <div className="empty-state"><AlertTriangle size={18}/> Hakuna taarifa kwenye kundi hili kwa sasa.</div>}
      </section>
    </>}
    <p className="empty-state">This workspace is scoped to your center. NEXUS does not automatically contact public emergency agencies; external dispatch requires a verified agency agreement and configured delivery channel.</p>
  </section>;
}
