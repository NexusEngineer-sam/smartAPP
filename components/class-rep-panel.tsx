"use client";
import { FormEvent, useEffect, useState } from "react";
import { Bell, CheckCheck, Send, ShieldCheck, Users, UserPlus, Search, RefreshCw, Trash2 } from "lucide-react";
type Message={id:string;title:string;body:string;createdAt:string};
type Person={id:string;name:string;email:string};
export default function ClassRepPanel(){
 const [className,setClassName]=useState<string|null>(null);
 const [memberCount,setMemberCount]=useState(0);
 const [members,setMembers]=useState<Person[]>([]);
 const [candidates,setCandidates]=useState<Person[]>([]);
 const [search,setSearch]=useState("");
 const [messages,setMessages]=useState<Message[]>([]);
 const [title,setTitle]=useState("");const [body,setBody]=useState("");
 const [error,setError]=useState("");const [notice,setNotice]=useState("");const [busy,setBusy]=useState(false);
 const [memberError,setMemberError]=useState("");const [memberNotice,setMemberNotice]=useState("");const [memberBusy,setMemberBusy]=useState("");
 async function load(){
  try{
   const [r,mr]=await Promise.all([fetch("/api/class-notifications",{cache:"no-store"}),fetch("/api/class-members",{cache:"no-store"})]);
   const d=await r.json();const md=await mr.json();
   if(r.ok){setClassName(d.className);setMemberCount(d.memberCount||0);setMessages(d.messages||[]);}
   else setError(d.error||"Could not load class notifications.");
   if(mr.ok){setClassName(md.className||d.className||null);setMembers(md.members||[]);setMemberCount((md.members||[]).length);}
   else setMemberError(md.error||"Could not load class members.");
  }catch{setError("Network error. Try again.");}
 }
 useEffect(()=>{void load();},[]);
 async function searchStudents(value:string){
  setSearch(value);setMemberError("");setMemberNotice("");
  if(value.trim().length<2){setCandidates([]);return;}
  try{const r=await fetch("/api/class-members?q="+encodeURIComponent(value.trim()),{cache:"no-store"});const d=await r.json();if(!r.ok)throw new Error(d.error||"Search failed.");setCandidates(d.candidates||[]);}
  catch(e){setMemberError(e instanceof Error?e.message:"Could not search students.");}
 }
 async function addStudent(student:Person){
  setMemberBusy(student.id);setMemberError("");setMemberNotice("");
  try{const r=await fetch("/api/class-members",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({studentId:student.id})});const d=await r.json();if(!r.ok)throw new Error(d.error||"Could not add student.");setMemberNotice(student.name+" added to "+d.className+".");setCandidates(x=>x.filter(p=>p.id!==student.id));setSearch("");await load();}
  catch(e){setMemberError(e instanceof Error?e.message:"Could not add student.");}
  finally{setMemberBusy("");}
 }
 async function deleteMessage(message:Message){
  if(!window.confirm("Futa tangazo hili la darasa? Huwezi kulirejesha."))return;
  setError("");setNotice("");
  try{const r=await fetch("/api/class-notifications",{method:"DELETE",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:message.id})});const d=await r.json();if(!r.ok)throw new Error(d.error||"Could not delete message.");setMessages(items=>items.filter(item=>item.id!==message.id));setNotice("Tangazo limefutwa kwenye darasa lako.");}
  catch(e){setError(e instanceof Error?e.message:"Could not delete message.");}
 }
 async function send(e:FormEvent){e.preventDefault();setBusy(true);setError("");setNotice("");try{const r=await fetch("/api/class-notifications",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({title,body})});const d=await r.json();if(!r.ok)throw new Error(d.error||"Message could not be sent.");setMessages(x=>[d.message,...x]);setTitle("");setBody("");setNotice("Sent to "+d.recipientCount+" class members.");}catch(e){setError(e instanceof Error?e.message:"Could not send notification.");}finally{setBusy(false);}}
 return <section className="wa-chat-shell wa-cr-shell" id="class-rep">
  <header className="wa-chat-header"><div className="wa-chat-avatar wa-cr-avatar"><Users size={20}/><i/></div><div className="wa-chat-heading"><b>{className||"Class Representative"}</b><span><span className="wa-online-dot"/> Class broadcast channel</span></div><div className="wa-chat-header-actions"><button type="button" onClick={()=>void load()} aria-label="Refresh class"><RefreshCw size={17}/></button></div></header>
  {!className?<div className="wa-chat-empty"><Users size={24}/><b>Class not assigned yet</b><span>Ask the administrator to assign you to your class.</span></div>:<>
   <div className="wa-chat-subbar wa-cr-subbar"><span><Users size={14}/> {memberCount} class members</span><span><ShieldCheck size={14}/> Class-only access</span></div>
   <section style={{padding:"14px 16px",borderBottom:"1px solid var(--line,#e5e7eb)",background:"var(--surface,#fff)",color:"var(--text,#111827)"}}>
    <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:10,marginBottom:10}}><b style={{fontSize:14,display:"flex",alignItems:"center",gap:7}}><UserPlus size={16}/> Add students to your class</b><span style={{fontSize:11,opacity:.7}}>{members.length} enrolled</span></div>
    <div style={{position:"relative"}}><Search size={16} style={{position:"absolute",left:11,top:12,opacity:.55}}/><input value={search} onChange={e=>void searchStudents(e.target.value)} placeholder="Search student by name or email…" style={{width:"100%",padding:"11px 12px 11px 35px",border:"1px solid #d8dce5",borderRadius:10,outline:"none",fontSize:13,background:"#fff",color:"#111827"}}/></div>
    {candidates.length>0&&<div style={{marginTop:8,border:"1px solid #e5e7eb",borderRadius:10,overflow:"hidden"}}>{candidates.map(p=><div key={p.id} style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:8,padding:"10px 11px",borderBottom:"1px solid #edf0f4",color:"#111827"}}><span style={{minWidth:0}}><b style={{display:"block",fontSize:12}}>{p.name}</b><small style={{fontSize:10,color:"#6b7280"}}>{p.email}</small></span><button type="button" onClick={()=>void addStudent(p)} disabled={!!memberBusy} style={{display:"flex",alignItems:"center",gap:5,border:0,borderRadius:8,padding:"8px 10px",background:"#1877f2",color:"#fff",fontSize:11,fontWeight:700,whiteSpace:"nowrap"}}>{memberBusy===p.id?"Adding…":<><UserPlus size={13}/> Add</>}</button></div>)}</div>}
    {search.trim().length>=2&&candidates.length===0&&!memberError&&<p style={{fontSize:11,color:"#6b7280",margin:"9px 2px 0"}}>No unassigned student accounts found for this search.</p>}
    {memberError&&<p style={{fontSize:11,color:"#dc2626",margin:"9px 2px 0"}}>{memberError}</p>}
    {memberNotice&&<p style={{fontSize:11,color:"#15803d",margin:"9px 2px 0"}}><CheckCheck size={13} style={{display:"inline",verticalAlign:"middle"}}/> {memberNotice}</p>}
    {members.length>0&&<details style={{marginTop:11}}><summary style={{fontSize:11,fontWeight:700,cursor:"pointer",color:"#4b5563"}}>View class members ({members.length})</summary><div style={{maxHeight:150,overflow:"auto",marginTop:7}}>{members.map(p=><div key={p.id} style={{padding:"6px 2px",fontSize:11,borderBottom:"1px solid #edf0f4",color:"#374151"}}><b>{p.name}</b><span style={{color:"#6b7280"}}> · {p.email}</span></div>)}</div></details>}
   </section>
   <div className="wa-chat-wall wa-cr-wall"><div className="wa-date-chip">YOUR CLASS BROADCASTS</div>
    {messages.length===0?<div className="wa-chat-empty"><span className="wa-empty-icon"><Bell size={23}/></span><b>No messages sent yet</b><span>Write an update below. It will reach members of this class only.</span></div>:[...messages].reverse().map(m=><article className="wa-message-row wa-message-out" key={m.id}><div className="wa-message-bubble"><span className="wa-message-author">You · Class Representative</span><b className="wa-message-title">{m.title}</b><p>{m.body}</p><div className="wa-message-meta"><span>{new Date(m.createdAt).toLocaleString([], {dateStyle:"medium",timeStyle:"short"})}</span><CheckCheck size={13}/><button type="button" onClick={()=>void deleteMessage(m)} aria-label="Delete class message" title="Delete message" style={{marginLeft:"auto",border:0,background:"transparent",color:"#dc6478",display:"inline-flex",alignItems:"center",gap:4,fontSize:10}}><Trash2 size={13}/> Delete</button></div></div></article>)}
   </div>
   <form className="wa-compose" onSubmit={send}><div className="wa-compose-fields"><input aria-label="Message title" required minLength={3} maxLength={120} value={title} onChange={e=>setTitle(e.target.value)} placeholder="Announcement title"/><textarea aria-label="Message" required minLength={5} maxLength={2000} rows={2} value={body} onChange={e=>setBody(e.target.value)} placeholder="Type a class update…"/></div><button className="wa-send-btn" disabled={busy||memberCount===0||!title.trim()||!body.trim()} aria-label="Send to class"><Send size={18}/></button>{error&&<p className="form-error">{error}</p>}{notice&&<p className="success-message"><CheckCheck size={13}/> {notice}</p>}</form>
   <footer className="wa-chat-footer"><span className="wa-lock"><ShieldCheck size={14}/> Visible only to your assigned class</span><span className="wa-refresh-note">Sent updates are saved</span></footer>
  </>}
 </section>;
}
