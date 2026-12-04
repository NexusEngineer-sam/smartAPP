"use client";
import { useEffect,useState } from "react";
import Link from "next/link";
import { ArrowLeft,Building2,Plus,RefreshCw,ShieldCheck,Users } from "lucide-react";
type Person={id:string;name:string;email:string;classGroupId?:string|null;role?:string};
type CampusClass={id:string;name:string;representative:Person|null;members:Person[]};
export default function ClassManagementPage(){
 const [classes,setClasses]=useState<CampusClass[]>([]),[students,setStudents]=useState<Person[]>([]),[reps,setReps]=useState<Person[]>([]);
 const [name,setName]=useState(""),[repId,setRepId]=useState(""),[memberIds,setMemberIds]=useState<string[]>([]);
 const [error,setError]=useState(""),[notice,setNotice]=useState(""),[busy,setBusy]=useState(false),[loading,setLoading]=useState(true);
 async function load(){setError("");try{const r=await fetch("/api/classes",{cache:"no-store"});const d=await r.json();if(!r.ok)throw new Error(d.error||"Could not load classes.");setClasses(d.classes||[]);setStudents(d.students||[]);setReps(d.reps||[]);}catch(e){setError(e instanceof Error?e.message:"Could not load classes.");}finally{setLoading(false);}}
 useEffect(()=>{void load();},[]);
 function toggle(id:string){setMemberIds(old=>old.includes(id)?old.filter(x=>x!==id):[...old,id]);}
 async function create(e:React.FormEvent){e.preventDefault();setBusy(true);setError("");setNotice("");try{const r=await fetch("/api/classes",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({name,representativeId:repId,memberIds})});const d=await r.json();if(!r.ok)throw new Error(d.error||"Could not create class.");setName("");setRepId("");setMemberIds([]);setNotice("Darasa limeundwa na CR amepewa jukumu.");await load();}catch(e){setError(e instanceof Error?e.message:"Could not create class.");}finally{setBusy(false);}}
 const panel:React.CSSProperties={background:"#111528",border:"1px solid #272c45",borderRadius:14,padding:20};
 const field:React.CSSProperties={width:"100%",padding:"12px",border:"1px solid #343956",borderRadius:9,background:"#0d1123",color:"#f3f3fb",fontSize:12};
 return <main style={{minHeight:"100vh",background:"#090b18",color:"#f3f3fb",padding:"26px 4%",fontFamily:"DM Sans, sans-serif"}}>
  <header style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:12,marginBottom:28}}><div><Link href="/" style={{color:"#a99cff",textDecoration:"none",fontSize:12,display:"inline-flex",gap:7,alignItems:"center"}}><ArrowLeft size={14}/> Back to Data Center</Link><div style={{display:"flex",alignItems:"center",gap:10,marginTop:14}}><span style={{width:38,height:38,borderRadius:12,display:"grid",placeItems:"center",background:"#302655",color:"#bbaaff"}}><Building2/></span><div><div style={{fontSize:9,letterSpacing:2,color:"#9d89ff",fontWeight:800}}>ROOT OWNER · CAMPUS OPERATIONS</div><h1 style={{fontSize:25,margin:"4px 0"}}>Class Management</h1></div></div><p style={{fontSize:12,color:"#9298b2",margin:"8px 0"}}>Assign a class representative and create the class roster. CRs can then add eligible student accounts from NEXUS.</p></div><button onClick={()=>void load()} style={{display:"flex",alignItems:"center",gap:7,padding:"10px 12px",border:"1px solid #343956",borderRadius:9,background:"#171b31",color:"#c3c6d8"}}><RefreshCw size={14}/> Refresh</button></header>
  <div style={{display:"grid",gridTemplateColumns:"minmax(280px,.9fr) minmax(300px,1.1fr)",gap:16,alignItems:"start"}}>
   <form onSubmit={create} style={panel}><div style={{fontSize:9,letterSpacing:1.8,color:"#9d89ff",fontWeight:800}}>ADMINISTRATOR ACTION</div><h2 style={{fontSize:17,margin:"8px 0 17px",display:"flex",gap:8,alignItems:"center"}}><ShieldCheck size={18}/> Create class & assign CR</h2>
    <label style={{display:"block",fontSize:11,color:"#aab0c8",marginBottom:7}}>Class name</label><input required minLength={3} maxLength={120} value={name} onChange={e=>setName(e.target.value)} placeholder="Software Engineering — Year 1" style={field}/>
    <label style={{display:"block",fontSize:11,color:"#aab0c8",margin:"15px 0 7px"}}>Choose CR account</label><select required value={repId} onChange={e=>setRepId(e.target.value)} style={field}><option value="">Select student / CR candidate</option>{reps.map(p=><option key={p.id} value={p.id}>{p.name} · {p.email}{p.role==="CLASS_REP"?" · Current CR":""}</option>)}</select>
    <div style={{fontSize:10,color:"#9298b2",lineHeight:1.6,marginTop:9}}>The selected account is promoted to CLASS_REP and linked to this class. One CR can represent one class only.</div>
    <label style={{display:"block",fontSize:11,color:"#aab0c8",margin:"16px 0 7px"}}>Initial students ({memberIds.length} selected)</label>
    <div style={{maxHeight:260,overflow:"auto",border:"1px solid #343956",borderRadius:9,padding:8}}>{students.filter(p=>p.id!==repId).map(p=><label key={p.id} style={{display:"flex",gap:9,alignItems:"center",padding:"8px 4px",borderBottom:"1px solid #252a43",fontSize:11}}><input type="checkbox" checked={memberIds.includes(p.id)} disabled={!!p.classGroupId} onChange={()=>toggle(p.id)}/><span><b>{p.name}</b><small style={{display:"block",color:"#9298b2"}}>{p.email}{p.classGroupId?" · Already assigned to a class":""}</small></span></label>)}</div>
    {error&&<p style={{fontSize:11,color:"#ff9aa9"}}>{error}</p>}{notice&&<p style={{fontSize:11,color:"#70dfb5"}}>{notice}</p>}
    <button disabled={busy||!repId} style={{width:"100%",marginTop:15,padding:13,border:0,borderRadius:9,background:"#7658e8",color:"#fff",fontWeight:800,display:"flex",justifyContent:"center",alignItems:"center",gap:8}}>{busy?"ASSIGNING…":<><Plus size={15}/> CREATE CLASS & ASSIGN CR</>}</button>
   </form>
   <section style={panel}><div style={{fontSize:9,letterSpacing:1.8,color:"#9d89ff",fontWeight:800}}>CAMPUS STRUCTURE</div><h2 style={{fontSize:17,margin:"8px 0 16px",display:"flex",gap:8,alignItems:"center"}}><Users size={18}/> Registered classes <span style={{fontSize:11,color:"#9298b2",fontWeight:500}}>({classes.length})</span></h2>
    {loading?<p style={{fontSize:12,color:"#9298b2"}}>Loading classes…</p>:classes.length?classes.map(c=><article key={c.id} style={{padding:"14px 0",borderTop:"1px solid #252a43"}}><b style={{fontSize:13}}>{c.name}</b><div style={{fontSize:11,color:"#b9b2d9",marginTop:5}}>CR: {c.representative?.name||"Not assigned"}</div><div style={{fontSize:10,color:"#9298b2",marginTop:5}}>{c.members.length} assigned students</div><div style={{fontSize:10,color:"#7e849f",marginTop:5}}>{c.members.slice(0,8).map(x=>x.name).join(" · ")}{c.members.length>8?" …":""}</div></article>):<p style={{fontSize:12,color:"#9298b2"}}>No class groups created yet.</p>}
   </section>
  </div>
  <p style={{fontSize:10,color:"#6f7691",marginTop:22}}>Security: only the configured ROOT OWNER can create classes and appoint CRs. Every assignment is recorded in the audit log.</p>
 </main>;
}
