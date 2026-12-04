"use client";
import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, Database, Megaphone, MessageSquare, Trash2, Video, RefreshCw, ShieldCheck } from "lucide-react";

type Item={id:string;title?:string;caption?:string;businessName?:string;status?:string;createdAt:string;sender?:{name:string};user?:{name:string};campusClass?:{name:string}};
type Data={announcements:Item[];ads:Item[];videos:Item[];classMessages:Item[]};
const style:React.CSSProperties={border:"1px solid #343956",borderRadius:9,background:"#0d1123",color:"#f3f3fb",padding:"9px 12px",fontSize:11};
export default function CleanupPage(){
 const [data,setData]=useState<Data>({announcements:[],ads:[],videos:[],classMessages:[]});
 const [error,setError]=useState("");const [notice,setNotice]=useState("");const [busy,setBusy]=useState("");
 const load=useCallback(async()=>{setError("");try{const r=await fetch("/api/cleanup",{cache:"no-store"});const j=await r.json();if(!r.ok)throw new Error(j.error||"Could not load records.");setData(j);}catch(e){setError(e instanceof Error?e.message:"Could not load records.");}},[]);
 useEffect(()=>{void load()},[load]);
 async function remove(type:string,item:Item){
  const name=item.title||item.caption||"this item";
  if(!window.confirm(`Delete "${name}" permanently? This cannot be undone.`))return;
  setBusy(item.id);setError("");setNotice("");
  try{const r=await fetch("/api/cleanup",{method:"DELETE",headers:{"content-type":"application/json"},body:JSON.stringify({type,id:item.id})});const j=await r.json();if(!r.ok)throw new Error(j.error||"Delete failed.");setNotice("Item deleted and recorded in the audit log.");await load();}
  catch(e){setError(e instanceof Error?e.message:"Delete failed.");}finally{setBusy("");}
 }
 function section(title:string,type:string,items:Item[],icon:React.ReactNode){
  return <section style={{marginTop:20,padding:18,border:"1px solid #292e49",borderRadius:14,background:"#111528"}}>
   <h2 style={{display:"flex",alignItems:"center",gap:9,fontSize:15,margin:"0 0 12px"}}>{icon}{title}<span style={{marginLeft:"auto",fontSize:10,color:"#9b9fb7"}}>{items.length} shown</span></h2>
   {items.length?items.map(item=><div key={item.id} style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:12,padding:"11px 0",borderTop:"1px solid #252a43"}}>
    <div style={{minWidth:0}}><b style={{display:"block",fontSize:11,overflowWrap:"anywhere"}}>{item.title||item.caption||"Untitled"}</b><small style={{display:"block",fontSize:9,color:"#9298b2",marginTop:4}}>{item.businessName||item.campusClass?.name||item.sender?.name||item.user?.name||""} · {new Date(item.createdAt).toLocaleString()}</small></div>
    <button disabled={!!busy} onClick={()=>void remove(type,item)} style={{...style,display:"flex",alignItems:"center",gap:6,color:"#ff9eaf",borderColor:"#663b50",flexShrink:0}}><Trash2 size={13}/>{busy===item.id?"Deleting…":"Delete"}</button>
   </div>):<p style={{fontSize:11,color:"#858ba5"}}>No records found.</p>}
  </section>
 }
 return <main style={{minHeight:"100vh",background:"#090b18",color:"#f3f3fb",padding:"24px max(16px,4vw)",fontFamily:"'DM Sans',sans-serif"}}>
  <div style={{maxWidth:1000,margin:"0 auto"}}>
   <a href="/" style={{display:"inline-flex",alignItems:"center",gap:7,color:"#b5a6ff",fontSize:11,textDecoration:"none"}}><ArrowLeft size={15}/> Back to Data Center</a>
   <header style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:12,marginTop:22}}>
    <div><div style={{fontSize:9,letterSpacing:2,color:"#a18cff",fontWeight:800}}>SYSTEM OWNER · DATA HYGIENE</div><h1 style={{fontSize:27,margin:"8px 0"}}>Content cleanup</h1><p style={{fontSize:11,color:"#9298b2",margin:0}}>Remove outdated campus content. Account records and financial ledgers are protected.</p></div>
    <button onClick={()=>void load()} style={{...style,display:"flex",alignItems:"center",gap:7}}><RefreshCw size={14}/> Refresh</button>
   </header>
   <div style={{display:"flex",gap:8,alignItems:"center",padding:12,background:"#172a29",border:"1px solid #285247",borderRadius:10,marginTop:18,fontSize:10,color:"#9ee4c8"}}><ShieldCheck size={15}/> Every deletion is permission-checked and written to the audit log. Deletes are permanent.</div>
   {error&&<p style={{color:"#ff9eaf",fontSize:11}}>{error}</p>}{notice&&<p style={{color:"#75dfb5",fontSize:11}}>{notice}</p>}
   {section("Announcements","ANNOUNCEMENT",data.announcements,<Database size={16}/>)}{section("Advertisements","AD",data.ads,<Megaphone size={16}/>)}{section("Campus videos","VIDEO",data.videos,<Video size={16}/>)}{section("Class broadcasts","CLASS_MESSAGE",data.classMessages,<MessageSquare size={16}/>)}
  </div>
 </main>
}
