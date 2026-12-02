"use client";

import { useEffect, useState } from "react";
import { Store, Plus, RefreshCw, Tag } from "lucide-react";

type Listing = { id:string; title:string; detail:string|null; amount:number|null; createdAt:string; seller:string; university:string|null; course:string|null; ownListing:boolean };

const money=(n:number)=>new Intl.NumberFormat("sw-TZ",{style:"currency",currency:"TZS",maximumFractionDigits:0}).format(n);

export default function CampusMarketplace(){
 const [items,setItems]=useState<Listing[]>([]);
 const [title,setTitle]=useState("");
 const [detail,setDetail]=useState("");
 const [amount,setAmount]=useState("");
 const [busy,setBusy]=useState(false);
 const [loading,setLoading]=useState(true);
 const [error,setError]=useState("");
 const [notice,setNotice]=useState("");
 async function load(){
  setLoading(true);setError("");
  try{const r=await fetch("/api/student-life",{cache:"no-store"});const d=await r.json();if(!r.ok)throw new Error(d.error||"Soko halijafunguka.");setItems(d.marketListings||[]);}
  catch(e){setError(e instanceof Error?e.message:"Imeshindikana kupakia soko.");}
  finally{setLoading(false);}
 }
 useEffect(()=>{void load();},[]);
 async function submit(e:React.FormEvent){
  e.preventDefault();setBusy(true);setError("");setNotice("");
  try{
   const r=await fetch("/api/student-life",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({section:"market",title,detail,amount:amount?Number(amount):null})});
   const d=await r.json();if(!r.ok)throw new Error(d.error||"Tangazo halijahifadhiwa.");
   setTitle("");setDetail("");setAmount("");setNotice("Tangazo lako limewekwa sokoni.");await load();
  }catch(e){setError(e instanceof Error?e.message:"Imeshindikana kuhifadhi.");}
  finally{setBusy(false);}
 }
 return <section className="study-planner">
  <div className="study-planner-hero"><div><span className="study-kicker"><Store size={15}/> NEXUS 2.1 · STUDENT MARKETPLACE</span><h2>Soko la wanafunzi.</h2><p>Nunua na uza bidhaa au huduma kwa wanafunzi wenzako. Kutana sehemu salama ya wazi na hakiki bidhaa kabla ya malipo.</p></div><div className="study-hero-icon"><Store size={29}/></div></div>
  <section className="surface-card" style={{padding:20,marginBottom:18}}>
   <div className="card-heading"><div><h3><Plus size={17}/> Weka tangazo</h3><p>Usiweke PIN, password au taarifa za siri kwenye tangazo.</p></div></div>
   <form onSubmit={submit} style={{display:"grid",gap:12}}>
    <label>Bidhaa au huduma<input required minLength={3} maxLength={140} value={title} onChange={e=>setTitle(e.target.value)} placeholder="Mfano: Scientific calculator"/></label>
    <label>Maelezo / jinsi ya kuwasiliana<textarea rows={3} maxLength={500} value={detail} onChange={e=>setDetail(e.target.value)} placeholder="Hali ya bidhaa, maelezo na njia salama ya kuwasiliana"/></label>
    <label>Bei (TZS, hiari)<input type="number" min="0" max="100000000" step="1" value={amount} onChange={e=>setAmount(e.target.value)} placeholder="Mfano 25000"/></label>
    <button className="primary-btn" disabled={busy}>{busy?"Inahifadhi…":"Chapisha tangazo"}</button>
   </form>
   {error&&<p className="form-error" role="alert">{error}</p>}{notice&&<p className="life-success" role="status">{notice}</p>}
  </section>
  <div className="card-heading"><div><h3><Tag size={17}/> Matangazo ya wanafunzi</h3><p>Matangazo mapya yanaonekana kwa wanafunzi wote walioingia.</p></div><button type="button" className="round-action" onClick={()=>void load()} aria-label="Refresh marketplace"><RefreshCw size={16}/></button></div>
  {loading?<div className="empty-state">Inapakia matangazo…</div>:items.length===0?<div className="empty-state"><Store size={26}/><b>Bado hakuna matangazo</b><span>Weka tangazo la kwanza la soko la wanafunzi.</span></div>:<div className="content-grid">{items.map(x=><article className="surface-card" key={x.id} style={{padding:18}}><span className="eyebrow">{x.ownListing?"TANGAZO LAKO":"STUDENT LISTING"}</span><h3>{x.title}</h3>{x.detail&&<p style={{whiteSpace:"pre-wrap"}}>{x.detail}</p>}{x.amount!==null&&<strong>{money(x.amount)}</strong>}<div className="daily-checkin-note">Muuzaji: {x.seller}{x.university?" · "+x.university:""}{x.course?" · "+x.course:""}</div><small>{new Date(x.createdAt).toLocaleDateString("sw-TZ")}</small></article>)}</div>}
 </section>;
}
