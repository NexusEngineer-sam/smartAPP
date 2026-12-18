"use client";
import { useEffect, useMemo, useState } from "react";
import { CalendarDays, Clock3, MapPin, Plus, Trash2, CheckCircle2, BookOpen, BellRing, Repeat2, GraduationCap } from "lucide-react";

type Kind="CLASS"|"STUDY"|"ASSIGNMENT"|"EXAM";
type Item={id:string;kind:Kind;title:string;courseCode:string|null;location:string|null;startsAt:string;endsAt:string|null;reminderMins:number;repeatWeekly:boolean;done:boolean};
type ScheduleFilter="ALL"|"TODAY"|"UPCOMING"|"COMPLETED";
const kinds:{value:Kind;label:string}[]=[{value:"CLASS",label:"Class / Lecture"},{value:"STUDY",label:"Study session"},{value:"ASSIGNMENT",label:"Assignment deadline"},{value:"EXAM",label:"Exam"}];
function localDate(d:Date){return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,10);}
export default function StudyPlanner(){
 const [items,setItems]=useState<Item[]>([]);
 const [kind,setKind]=useState<Kind>("CLASS");
 const [title,setTitle]=useState("");
 const [courseCode,setCourseCode]=useState("");
 const [location,setLocation]=useState("");
 const [date,setDate]=useState(localDate(new Date()));
 const [time,setTime]=useState("08:00");
 const [endTime,setEndTime]=useState("10:00");
 const [reminder,setReminder]=useState("30");
 const [repeat,setRepeat]=useState(false);
 const [busy,setBusy]=useState(false);
 const [loading,setLoading]=useState(true);
 const [error,setError]=useState("");
 const [notice,setNotice]=useState("");
 const [filter,setFilter]=useState<ScheduleFilter>("ALL");
 const [pendingDelete,setPendingDelete]=useState<Item|null>(null);
 async function load(){
  setLoading(true);setError("");
  try{const r=await fetch("/api/personal-schedule",{cache:"no-store"});const d=await r.json();if(!r.ok)throw new Error(d.error||"Imeshindikana kupakia ratiba.");setItems(d.items||[]);}
  catch(e){setError(e instanceof Error?e.message:"Imeshindikana kupakia ratiba.");}
  finally{setLoading(false);}
 }
 useEffect(()=>{void load();},[]);
 const upcoming=useMemo(()=>items.filter(x=>!x.done).sort((a,b)=>new Date(a.startsAt).getTime()-new Date(b.startsAt).getTime()),[items]);
 const todayKey=localDate(new Date());
 const counts=useMemo(()=>({ALL:items.length,TODAY:items.filter(x=>!x.done&&localDate(new Date(x.startsAt))===todayKey).length,UPCOMING:upcoming.length,COMPLETED:items.filter(x=>x.done).length}),[items,upcoming,todayKey]);
 const visibleItems=useMemo(()=>items.filter(x=>filter==="ALL"?true:filter==="COMPLETED"?x.done:filter==="TODAY"?!x.done&&localDate(new Date(x.startsAt))===todayKey:!x.done&&new Date(x.startsAt).getTime()>=Date.now()).sort((a,b)=>new Date(a.startsAt).getTime()-new Date(b.startsAt).getTime()),[items,filter,todayKey]);
 async function add(){
  if(!title.trim()||!date||!time){setError("Jaza jina, tarehe na muda.");return;}
  setBusy(true);setError("");setNotice("");
  try{
   const start=new Date(date+"T"+time);
   const end=kind==="CLASS"&&endTime?new Date(date+"T"+endTime):null;
   if(Number.isNaN(start.getTime()))throw new Error("Tarehe au muda wa kuanza si sahihi.");
   if(end&&(!Number.isFinite(end.getTime())||end<=start))throw new Error("Muda wa kumaliza lazima uwe baada ya muda wa kuanza.");
   const r=await fetch("/api/personal-schedule",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({kind,title:title.trim(),courseCode:courseCode.trim()||null,location:location.trim()||null,startsAt:start.toISOString(),endsAt:end?.toISOString()||null,reminderMins:Number(reminder),repeatWeekly:kind==="CLASS"&&repeat})});
   const d=await r.json();if(!r.ok)throw new Error(d.error||"Imeshindikana kuhifadhi ratiba.");
   setItems(old=>[...old,d.item].sort((a,b)=>new Date(a.startsAt).getTime()-new Date(b.startsAt).getTime()));
   setTitle("");setCourseCode("");setLocation("");setNotice("Ratiba imehifadhiwa kikamilifu.");setFilter("ALL");
  }catch(e){setError(e instanceof Error?e.message:"Imeshindikana kuhifadhi.");}
  finally{setBusy(false);}
 }
 async function toggle(item:Item){
  setError("");setNotice("");
  try{const r=await fetch("/api/personal-schedule",{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:item.id,done:!item.done})});const d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.error||"Imeshindikana kusasisha ratiba.");setItems(old=>old.map(x=>x.id===item.id?{...x,done:!x.done}:x));setNotice(item.done?"Ratiba imerudishwa kwenye shughuli zinazoendelea.":"Hongera! Ratiba imewekewa alama kuwa imekamilika.");}
  catch(e){setError(e instanceof Error?e.message:"Imeshindikana kusasisha ratiba.");}
 }
 async function remove(item:Item){
  setError("");setNotice("");
  try{const r=await fetch("/api/personal-schedule",{method:"DELETE",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:item.id})});const d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.error||"Imeshindikana kufuta ratiba.");setItems(old=>old.filter(x=>x.id!==item.id));setPendingDelete(null);setNotice("Ratiba imefutwa kikamilifu.");}
  catch(e){setError(e instanceof Error?e.message:"Imeshindikana kufuta ratiba.");}
 }
 const label=(k:Kind)=>kinds.find(x=>x.value===k)?.label||k;
 return <section className="study-planner">
  <div className="study-planner-heading"><h2>Ratiba yangu</h2></div>
  <div className="study-layout">
   <section className="surface-card study-list-card"><div className="card-heading"><div><h3>Ratiba yangu</h3><p>{upcoming.length} shughuli ambazo hazijakamilika</p></div><span className="study-count">{upcoming.length}</span></div>
    <div className="study-filter-tabs" role="tablist" aria-label="Chuja ratiba">{([{id:"ALL",label:"Zote"},{id:"TODAY",label:"Leo"},{id:"UPCOMING",label:"Zinazofuata"},{id:"COMPLETED",label:"Zilizokamilika"}] as const).map(tab=><button key={tab.id} type="button" role="tab" aria-selected={filter===tab.id} onClick={()=>setFilter(tab.id)} style={{border:filter===tab.id?"1px solid #1877f2":"1px solid #dbe3ee",background:filter===tab.id?"#eaf3ff":"#fff",color:filter===tab.id?"#145db5":"#526174",borderRadius:999,padding:"8px 12px",fontWeight:700,fontSize:12,cursor:"pointer"}}>{tab.label} <span>{counts[tab.id]}</span></button>)}</div>
    {loading?<div className="empty-state">Inapakia ratiba…</div>:items.length===0?<div className="empty-state"><CalendarDays size={26}/><b>Bado hujaweka ratiba</b><span>Ongeza lecture, study session, assignment au mtihani.</span></div>:visibleItems.length===0?<div className="empty-state"><CalendarDays size={26}/><b>Hakuna ratiba kwenye kichujio hiki</b><span>Chagua kichujio kingine au ongeza shughuli mpya.</span></div>:<div className="study-items">{visibleItems.map(item=><article className={`study-item ${item.done?"is-done":""}`} key={item.id}><button className="study-done" type="button" onClick={()=>void toggle(item)} aria-label={item.done?"Mark incomplete":"Mark complete"}><CheckCircle2 size={19}/></button><div className="study-item-main"><span className="study-type">{label(item.kind)}{item.repeatWeekly&&" · Kila wiki"}</span><b>{item.title}</b><small><CalendarDays size={13}/>{new Date(item.startsAt).toLocaleDateString("sw-TZ",{weekday:"short",day:"numeric",month:"short",year:"numeric"})} · <Clock3 size={13}/>{new Date(item.startsAt).toLocaleTimeString("sw-TZ",{hour:"2-digit",minute:"2-digit"})}{item.endsAt?" – "+new Date(item.endsAt).toLocaleTimeString("sw-TZ",{hour:"2-digit",minute:"2-digit"}):""}</small>{(item.courseCode||item.location)&&<small>{item.courseCode||""}{item.courseCode&&item.location?" · ":""}{item.location?<><MapPin size={12}/>{item.location}</>:""}</small>}<small><BellRing size={12}/> Ukumbusho: {item.reminderMins===0?"Umezimwa":item.reminderMins===60?"Saa 1 kabla":item.reminderMins===1440?"Siku 1 kabla":item.reminderMins+" dakika kabla"}</small></div><button className="study-delete" type="button" onClick={()=>setPendingDelete(item)} aria-label="Delete schedule"><Trash2 size={16}/></button></article>)}</div>}
    {notice&&<p className="life-success" role="status">{notice}</p>}
   </section>   <section className="surface-card study-form-card"><div className="card-heading"><div><h3><Plus size={16}/> Ongeza ratiba</h3><p>Jaza taarifa za lecture au kazi ya masomo.</p></div></div>
    <label>Aina ya ratiba<select value={kind} onChange={e=>{setKind(e.target.value as Kind);setRepeat(false);}}>{kinds.map(x=><option key={x.value} value={x.value}>{x.label}</option>)}</select></label>
    <label>Jina / Somo<input value={title} onChange={e=>setTitle(e.target.value)} placeholder="Mfano: Data Structures"/></label>
    <div className="study-form-row"><label>Course code (si lazima)<input value={courseCode} onChange={e=>setCourseCode(e.target.value)} placeholder="CS 210"/></label><label>{kind==="CLASS"?"Chumba":"Mahali / Maelezo"}<input value={location} onChange={e=>setLocation(e.target.value)} placeholder="Room B12"/></label></div>
    <div className="study-form-row"><label>Tarehe<input type="date" value={date} onChange={e=>setDate(e.target.value)}/></label><label>Muda wa kuanza / deadline<input type="time" value={time} onChange={e=>setTime(e.target.value)}/></label></div>
    {kind==="CLASS"&&<label>Muda wa kumaliza<input type="time" value={endTime} onChange={e=>setEndTime(e.target.value)}/></label>}
    <label><BellRing size={14}/> Nikumbushe kabla<select value={reminder} onChange={e=>setReminder(e.target.value)}><option value="0">Usinikumbushe</option><option value="5">Dakika 5</option><option value="10">Dakika 10</option><option value="15">Dakika 15</option><option value="30">Dakika 30 (30, 15 na 5 kabla)</option><option value="60">Saa 1</option><option value="120">Saa 2</option><option value="1440">Siku 1</option></select></label>
    {kind==="CLASS"&&<label className="study-repeat"><input type="checkbox" checked={repeat} onChange={e=>setRepeat(e.target.checked)}/><span><Repeat2 size={15}/> Rudia kila wiki siku hii</span></label>}
    {error&&<p className="form-error" role="alert">{error}</p>}{notice&&<p className="life-success" role="status">{notice}</p>}
    <button className="primary-btn" type="button" onClick={()=>void add()} disabled={busy}>{busy?"Inahifadhi…":"Hifadhi ratiba yangu"}</button>
   </section>

  </div>
  {pendingDelete&&<div role="presentation" onMouseDown={e=>{if(e.target===e.currentTarget)setPendingDelete(null);}} style={{position:"fixed",inset:0,zIndex:1000,background:"rgba(10,20,35,.55)",display:"grid",placeItems:"center",padding:20}}><section role="dialog" aria-modal="true" aria-labelledby="schedule-delete-title" style={{width:"min(100%,420px)",background:"#fff",borderRadius:18,padding:24,boxShadow:"0 24px 80px rgba(0,0,0,.25)"}}><div style={{width:44,height:44,borderRadius:14,background:"#fff1f0",color:"#d92d20",display:"grid",placeItems:"center",marginBottom:14}}><Trash2 size={21}/></div><h3 id="schedule-delete-title" style={{margin:"0 0 8px",color:"#172033"}}>Thibitisha kufuta ratiba</h3><p style={{margin:"0 0 20px",color:"#667085",lineHeight:1.55}}>Una uhakika unataka kufuta <b>{pendingDelete.title}</b>? Kitendo hiki hakiwezi kutenguliwa.</p><div style={{display:"flex",justifyContent:"flex-end",gap:10}}><button type="button" onClick={()=>setPendingDelete(null)} style={{border:"1px solid #d0d5dd",background:"#fff",borderRadius:10,padding:"10px 15px",fontWeight:700}}>Ghairi</button><button type="button" onClick={()=>void remove(pendingDelete)} style={{border:0,background:"#d92d20",color:"#fff",borderRadius:10,padding:"10px 15px",fontWeight:700}}>Ndiyo, futa</button></div></section></div>}
  <div className="study-reminder-note"><BellRing size={16}/><span>Kwa ukumbusho kufika hata app ikiwa imefungwa, washa <b>Phone alerts</b> kwenye alama ya kengele na ruhusu notifications. Server pia inahitaji ratiba ya kuendesha reminder job na VAPID keys.</span></div>
 </section>;
}
