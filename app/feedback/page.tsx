"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Lightbulb, Send, MessageSquareText } from "lucide-react";

type Item = { id:string; category:string; title:string; message:string; status:string; adminReply:string|null; repliedAt:string|null; createdAt:string };
export default function FeedbackPage() {
  const router=useRouter();
  const [items,setItems]=useState<Item[]>([]);
  const [category,setCategory]=useState("IDEA");
  const [title,setTitle]=useState("");
  const [message,setMessage]=useState("");
  const [loading,setLoading]=useState(true);
  const [saving,setSaving]=useState(false);
  const [notice,setNotice]=useState("");
  const [error,setError]=useState("");
  async function load(){try{const r=await fetch("/api/feedback",{cache:"no-store"});const d=await r.json();if(!r.ok)throw new Error(d.error);setItems(d.items||[]);}catch(e){setError(e instanceof Error?e.message:"Imeshindikana kupakia maoni.");}finally{setLoading(false);}}
  useEffect(()=>{router.prefetch("/");void load();},[router]);
  async function submit(e:FormEvent){e.preventDefault();setSaving(true);setError("");setNotice("");try{const r=await fetch("/api/feedback",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({category,title,message})});const d=await r.json();if(!r.ok)throw new Error(d.error||"Imeshindikana kutuma.");setItems(v=>[d.item,...v]);setTitle("");setMessage("");setNotice("Asante! Maoni yako yamefikishwa kwa timu ya NEXUS.");}catch(e){setError(e instanceof Error?e.message:"Jaribu tena.");}finally{setSaving(false);}}
  return <main className="feedback-page"><div className="feedback-wrap"><button type="button" className="feedback-back" onClick={()=>router.replace("/",{scroll:false})}><ArrowLeft size={16}/> Rudi NEXUS</button><header className="feedback-hero"><span className="feedback-icon"><Lightbulb/></span><div><span className="eyebrow">NEXUS COMMUNITY VOICE</span><h1>Maoni na mapendekezo</h1><p>Ripoti hitilafu, pendekeza maboresho au shiriki wazo litakaloboresha NEXUS.</p></div></header>
  <form className="feedback-form" onSubmit={submit}><label>Aina ya maoni<select value={category} onChange={e=>setCategory(e.target.value)}><option value="IDEA">Wazo / Pendekezo</option><option value="BUG">Kuripoti hitilafu</option><option value="UI_UX">Muonekano na matumizi</option><option value="OTHER">Mengineyo</option></select></label><label>Kichwa<input required minLength={4} maxLength={120} value={title} onChange={e=>setTitle(e.target.value)} placeholder="Mfano: Ongeza feature ya..." /></label><label>Maelezo<textarea required minLength={10} maxLength={3000} rows={5} value={message} onChange={e=>setMessage(e.target.value)} placeholder="Eleza wazo au tatizo kwa ufupi na kwa uwazi..."/></label>{error&&<p className="feedback-error">{error}</p>}{notice&&<p className="feedback-success">{notice}</p>}<button className="feedback-submit" disabled={saving}><Send size={15}/>{saving?"Inatuma...":"Tuma kwa Developer"}</button></form>
  <section className="feedback-history"><div className="feedback-section-title"><div><span className="eyebrow">YOUR SUBMISSIONS</span><h2>Maoni uliyotuma</h2></div><MessageSquareText size={20}/></div>{loading?<p className="feedback-muted">Inapakia...</p>:items.length===0?<p className="feedback-muted">Bado hujatuma maoni yoyote.</p>:items.map(item=><article className="feedback-item" key={item.id}><div className="feedback-item-top"><b>{item.title}</b><span className={"feedback-status "+item.status.toLowerCase()}>{item.status==="OPEN"?"Yamepokelewa":item.status==="IN_PROGRESS"?"Yanafanyiwa kazi":item.status==="RESOLVED"?"Yamekamilika":"Yamefungwa"}</span></div><p>{item.message}</p><small>{new Date(item.createdAt).toLocaleString()}</small>{item.adminReply&&<div className="feedback-reply"><b>Jibu kutoka NEXUS Team</b><p>{item.adminReply}</p></div>}</article>)}</section></div></main>;
}
