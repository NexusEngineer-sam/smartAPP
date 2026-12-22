"use client";

import { useEffect, useState } from "react";
import { Globe2, Plus, RefreshCw, ShieldCheck } from "lucide-react";

type Center = { id:string; name:string; countryCode:string; adminArea:string|null; district:string|null; agencyType:string; managerName:string|null; managerEmail:string|null; assignedReports:number; isActive:boolean };
export default function AdminShieldCenters() {
  const [centers,setCenters]=useState<Center[]>([]);
  const [form,setForm]=useState({name:"",countryCode:"",adminArea:"",district:"",agencyType:"GENERAL",hazardTypes:"*",contactEmail:"",managerEmail:""});
  const [busy,setBusy]=useState(false); const [error,setError]=useState(""); const [notice,setNotice]=useState("");
  async function load(){setError("");try{const r=await fetch("/api/admin/shield-centers",{cache:"no-store"});const d=await r.json();if(!r.ok)throw new Error(d.error||"Could not load centers.");setCenters(d.centers||[]);}catch(e){setError(e instanceof Error?e.message:"Center registry unavailable.");}}
  useEffect(()=>{void load();},[]);
  async function create(e:React.FormEvent){e.preventDefault();setBusy(true);setError("");setNotice("");try{const r=await fetch("/api/admin/shield-centers",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({...form,countryCode:form.countryCode.toUpperCase(),adminArea:form.adminArea||null,district:form.district||null,contactEmail:form.contactEmail||null,hazardTypes:form.hazardTypes.split(",").map(v=>v.trim()).filter(Boolean)})});const d=await r.json();if(!r.ok)throw new Error(d.error||"Could not create center.");setNotice("Safety center created and manager assigned.");setForm({name:"",countryCode:"",adminArea:"",district:"",agencyType:"GENERAL",hazardTypes:"*",contactEmail:"",managerEmail:""});await load();}catch(e){setError(e instanceof Error?e.message:"Creation failed.");}finally{setBusy(false);}}
  const field=(key:keyof typeof form,label:string,placeholder:string,type="text")=><label className="shield-center-field">{label}<input type={type} value={form[key]} placeholder={placeholder} onChange={e=>setForm(v=>({...v,[key]:e.target.value}))} required={key==="name"||key==="countryCode"||key==="managerEmail"}/></label>;
  return <section className="admin-console"><div className="card-heading"><div><span className="eyebrow">GLOBAL SAFETY NETWORK</span><h2><Globe2 size={18}/> Safety center registry</h2><p>Create country, regional, district or agency desks and assign their managers.</p></div><button className="admin-refresh" type="button" onClick={()=>void load()}><RefreshCw size={14}/> Refresh</button></div>
  {error&&<p className="form-error" role="alert">{error}</p>}{notice&&<p className="success-message" role="status">{notice}</p>}
  <form className="admin-table-card shield-center-form" onSubmit={create}>
    {field("name","Center name","Dar es Salaam Fire & Rescue")}
    {field("countryCode","ISO country code","TZ")}
    {field("adminArea","Region / state (optional)","Dar es Salaam")}
    {field("district","District / city (optional)","Ilala")}
    <label className="shield-center-field">Agency type<select value={form.agencyType} onChange={e=>setForm(v=>({...v,agencyType:e.target.value}))}><option value="GENERAL">General safety</option><option value="POLICE">Police</option><option value="FIRE">Fire & rescue</option><option value="MEDICAL">Medical</option><option value="DISASTER">Disaster management</option><option value="CAMPUS">Campus security</option></select></label>
    {field("hazardTypes","Hazard types (comma-separated; * = all)","*, Fire, Flooding")}
    {field("contactEmail","Official contact email (optional)","safety@example.org","email")}
    {field("managerEmail","NEXUS manager account email","manager@example.org","email")}
    <button className="table-action" type="submit" disabled={busy}><Plus size={14}/>{busy?"Creating…":"Create safety center"}</button>
  </form>
  <div className="admin-table-card"><h3><ShieldCheck size={17}/> Registered centers ({centers.length})</h3>{centers.map(c=><article className="admin-record" key={c.id}><div style={{flex:1,minWidth:0}}><b>{c.name}</b><small>{c.countryCode}{c.adminArea?" · "+c.adminArea:" · National coverage"}{c.district?" · "+c.district:""} · {c.agencyType}</small><small>Manager: {c.managerName||"Not assigned"} {c.managerEmail?"· "+c.managerEmail:""}</small><small>{c.assignedReports} routed reports · {c.isActive?"Active":"Inactive"}</small></div></article>)}{!centers.length&&<p className="empty-state">No safety centers registered yet.</p>}</div>
  <p className="empty-state">Only create a center after confirming the organization, its coverage area and the manager's identity. NEXUS center registration does not itself establish an official government partnership.</p></section>;
}
