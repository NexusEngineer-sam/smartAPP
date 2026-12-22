"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, BadgeCheck, ExternalLink, RefreshCw, ShieldCheck, XCircle } from "lucide-react";

type Report = {
  id: string; type: string; details: string; latitude: number | null; longitude: number | null;
  status: "UNVERIFIED" | "VERIFIED" | "REJECTED"; createdAt: string;
  reporterId: string; reporterName: string; reporterEmail: string;
};
type Metrics = { total: number; unverified: number; verified: number; rejected: number };

export default function AdminShieldReports() {
  const [reports, setReports] = useState<Report[]>([]);
  const [metrics, setMetrics] = useState<Metrics>({ total: 0, unverified: 0, verified: 0, rejected: 0 });
  const [filter, setFilter] = useState<"ALL" | Report["status"]>("UNVERIFIED");
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    setError("");
    try {
      const response = await fetch("/api/admin/shield-reports", { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not load safety reports.");
      setReports(data.reports ?? []);
      setMetrics(data.metrics ?? { total: 0, unverified: 0, verified: 0, rejected: 0 });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Safety reports could not be loaded.");
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  async function review(report: Report, status: "VERIFIED" | "REJECTED") {
    setBusyId(report.id); setError(""); setNotice("");
    try {
      const response = await fetch("/api/admin/shield-reports", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reportId: report.id, status }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Report review failed.");
      setReports(current => current.map(item => item.id === report.id ? { ...item, status } : item));
      setMetrics(current => ({
        ...current,
        unverified: Math.max(0, current.unverified - (report.status === "UNVERIFIED" ? 1 : 0)),
        verified: current.verified + (status === "VERIFIED" && report.status !== "VERIFIED" ? 1 : status === "REJECTED" && report.status === "VERIFIED" ? -1 : 0),
        rejected: current.rejected + (status === "REJECTED" && report.status !== "REJECTED" ? 1 : status === "VERIFIED" && report.status === "REJECTED" ? -1 : 0),
      }));
      setNotice(status === "VERIFIED" ? "Taarifa imethibitishwa." : "Taarifa imekataliwa.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not review report.");
    } finally { setBusyId(""); }
  }

  const visible = reports.filter(report => filter === "ALL" || report.status === filter);
  return <section className="admin-console" aria-labelledby="shield-review-title">
    <div className="card-heading">
      <div><span className="eyebrow">NEXUS SHIELD · SAFETY GOVERNANCE</span><h2 id="shield-review-title">Safety Control Center</h2><p>Review community hazard reports before marking them as verified.</p></div>
      <button className="admin-refresh" type="button" onClick={() => void load()}><RefreshCw size={14}/> Refresh</button>
    </div>
    {error && <p className="form-error" role="alert">{error}</p>}
    {notice && <p className="success-message" role="status">{notice}</p>}
    <div className="admin-work-grid">
      {([
        ["All reports", metrics.total, "ALL"],
        ["Awaiting review", metrics.unverified, "UNVERIFIED"],
        ["Verified", metrics.verified, "VERIFIED"],
        ["Rejected", metrics.rejected, "REJECTED"],
      ] as const).map(([label, count, value]) => <button key={value} type="button" className={filter === value ? "admin-table-card active" : "admin-table-card"} onClick={() => setFilter(value)} aria-pressed={filter === value}>
        <span className="eyebrow">{label}</span><strong style={{ display: "block", fontSize: 26, marginTop: 8 }}>{count}</strong>
      </button>)}
    </div>
    <section className="admin-table-card">
      <div className="card-heading"><div><h3><ShieldCheck size={17}/> Hazard review queue</h3><p>{visible.length} reports shown · newest first</p></div></div>
      {visible.map(report => <article className="admin-record" key={report.id}>
        <div style={{ minWidth: 0, flex: 1 }}>
          <b>{report.type}</b>
          <p style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{report.details}</p>
          <small>Reporter: {report.reporterName} · {report.reporterEmail}</small>
          <small>{new Date(report.createdAt).toLocaleString()}</small>
          <small className={report.status === "VERIFIED" ? "status-active" : "status-inactive"}>{report.status}</small>
          {report.latitude !== null && report.longitude !== null && <small><a href={`https://www.google.com/maps?q=${report.latitude},${report.longitude}`} target="_blank" rel="noreferrer">Open reported location <ExternalLink size={12}/></a></small>}
        </div>
        <div className="record-actions">
          {report.status !== "VERIFIED" && <button className="table-action" type="button" disabled={busyId === report.id} onClick={() => void review(report, "VERIFIED")}><BadgeCheck size={13}/> Verify</button>}
          {report.status !== "REJECTED" && <button className="table-action danger-action" type="button" disabled={busyId === report.id} onClick={() => void review(report, "REJECTED")}><XCircle size={13}/> Reject</button>}
        </div>
      </article>)}
      {!visible.length && <div className="empty-state"><AlertTriangle size={18}/> Hakuna taarifa kwenye kundi hili kwa sasa.</div>}
    </section>
    <p className="empty-state">Verification means an administrator reviewed the submission; it does not independently prove the incident. Confirm urgent incidents with campus or local emergency services.</p>
  </section>;
}
