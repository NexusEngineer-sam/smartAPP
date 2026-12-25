"use client";

import { useState } from "react";
import { Activity, ArrowLeft, Bot, CheckCircle2, CircleAlert, Database, Link2, Loader2, LockKeyhole, ShieldAlert, ShieldCheck, Terminal, UserCheck, UserX } from "lucide-react";

type Result = { title?: string; summary?: string; items?: string[]; status?: string; checks?: {name:string;status:string;detail:string}[]; latencyMs?:number; checkedAt?:string; verdict?:string; score?:number; host?:string; reasons?:string[]; target?:{id?:string;name:string;email:string;nexusId:string;role:string}; reason?:string; action?:string };
export default function AdminBotPage() {
  const [command,setCommand]=useState<"HEALTH_CHECK"|"SYSTEM_DIAGNOSTICS"|"DATABASE_AUDIT"|"SECURITY_AUDIT"|"SCAN_LINK"|"SUSPEND_USER"|"UNSUSPEND_USER"|"HELP">("HEALTH_CHECK");
  const [url,setUrl]=useState("");
  const [identifier,setIdentifier]=useState("");
  const [reason,setReason]=useState("");
  const [pendingConfirm,setPendingConfirm]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [result,setResult]=useState<Result|null>(null);
  async function run() {
    setBusy(true);setError("");setResult(null);setPendingConfirm(false);
    try {
      const isAccountAction=command==="SUSPEND_USER"||command==="UNSUSPEND_USER";
      const response=await fetch("/api/admin-bot/command",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({command,...(command==="SCAN_LINK"?{url}:{}),...(isAccountAction?{identifier,reason,confirmed:false}:{})})});
      const data=await response.json();
      if(!response.ok)throw new Error(data.error||"Command failed.");
      setResult(data.result);
      if(data.confirmationRequired)setPendingConfirm(true);
    } catch(e) { setError(e instanceof Error?e.message:"Command failed."); }
    finally { setBusy(false); }
  }
  async function confirmAccountAction() {
    setBusy(true);setError("");
    try {
      const response=await fetch("/api/admin-bot/command",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({command,identifier,reason,confirmed:true})});
      const data=await response.json();
      if(!response.ok)throw new Error(data.error||"Account action failed.");
      setResult(data.result);setPendingConfirm(false);
    } catch(e) { setError(e instanceof Error?e.message:"Account action failed."); }
    finally { setBusy(false); }
  }
  const tone=(v:string)=>v==="HEALTHY"||v==="PASS"||v==="LOW_RISK"?"#6edbb3":v==="INFO"?"#9da4bc":v==="REVIEW"?"#f0c36d":"#ff8299";
  const card:React.CSSProperties={border:"1px solid #292e49",borderRadius:13,padding:16,background:"#111528",color:"#f3f3fb",textAlign:"left"};
  return <main style={{minHeight:"100vh",background:"#090b18",color:"#f3f3fb",padding:"24px 4%",fontFamily:"DM Sans, sans-serif"}}>
    <div style={{maxWidth:1050,margin:"0 auto"}}>
      <a href="/" style={{display:"inline-flex",alignItems:"center",gap:8,color:"#aaa2d3",fontSize:12,textDecoration:"none",marginBottom:26}}><ArrowLeft size={15}/> Back to Data Center</a>
      <header style={{display:"flex",alignItems:"center",gap:14,marginBottom:24}}>
        <div style={{width:52,height:52,borderRadius:16,display:"grid",placeItems:"center",background:"linear-gradient(135deg,#5b8cff,#6650d8)"}}><Bot size={27}/></div>
        <div><div style={{fontSize:9,letterSpacing:2,fontWeight:800,color:"#9d8bff"}}>ROOT OWNER INTELLIGENCE</div><h1 style={{fontSize:30,margin:"5px 0 3px"}}>NEXUS ADMIN BOT</h1><p style={{margin:0,color:"#969db8",fontSize:12}}>Administration, security inspection and system diagnostics.</p></div>
      </header>
      <div style={{display:"flex",alignItems:"center",gap:8,border:"1px solid #29443f",background:"#10231f",padding:"11px 14px",borderRadius:11,fontSize:11,color:"#8fe0bd",marginBottom:20}}><LockKeyhole size={15}/> Root Owner only · Every command is permission-checked and audit-logged.</div>
      <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(220px,1fr))",gap:12,marginBottom:18}}>
        {[{icon:<Activity/>,name:"System diagnostics",desc:"Runtime, database response and configured integrations.",value:"SYSTEM_DIAGNOSTICS" as const},{icon:<Database/>,name:"Database audit",desc:"Read-only records, sessions and audit-log checks.",value:"DATABASE_AUDIT" as const},{icon:<ShieldCheck/>,name:"Security audit",desc:"Review account roles, inactive accounts and expired sessions.",value:"SECURITY_AUDIT" as const},{icon:<Activity/>,name:"Quick health check",desc:"Fast PostgreSQL and core record connectivity check.",value:"HEALTH_CHECK" as const},{icon:<ShieldAlert/>,name:"Spam & phishing link scan",desc:"Inspect a URL for suspicious patterns; no URL is opened.",value:"SCAN_LINK" as const},{icon:<UserX/>,name:"Suspend user",desc:"Block one account after reviewing its identity and confirming the action.",value:"SUSPEND_USER" as const},{icon:<UserCheck/>,name:"Restore user",desc:"Restore access to one previously suspended account.",value:"UNSUSPEND_USER" as const},{icon:<Terminal/>,name:"Command help",desc:"See the supported ADMIN BOT commands.",value:"HELP" as const}].map(x=><button key={x.value} onClick={()=>{setCommand(x.value);setResult(null);setError("")}} style={{...card,border:command===x.value?"1px solid #8d78ff":card.border}}><span style={{color:"#ad9cff"}}>{x.icon}</span><b style={{display:"block",fontSize:13,margin:"10px 0 5px"}}>{x.name}</b><small style={{color:"#969db8",lineHeight:1.5}}>{x.desc}</small></button>)}
      </div>
      <section style={{border:"1px solid #292e49",borderRadius:15,padding:18,background:"#111528"}}>
        <div style={{fontSize:9,letterSpacing:1.5,color:"#9d8bff",fontWeight:800,marginBottom:12}}>COMMAND CONSOLE</div>
        {command==="SCAN_LINK"&&<label style={{display:"block",fontSize:11,color:"#aeb3c8",marginBottom:12}}>URL ya kukagua<input value={url} onChange={e=>setUrl(e.target.value)} placeholder="https://example.com/path" style={{display:"block",width:"100%",marginTop:8,padding:13,borderRadius:9,border:"1px solid #343956",background:"#0b1022",color:"#fff",outline:"none"}}/></label>}
        {(command==="SUSPEND_USER"||command==="UNSUSPEND_USER")&&<><label style={{display:"block",fontSize:11,color:"#aeb3c8",marginBottom:12}}>Email au NEXUS ID ya mtumiaji<input value={identifier} onChange={e=>{setIdentifier(e.target.value);setPendingConfirm(false);setResult(null)}} placeholder="student@example.com au NEXUS ID" style={{display:"block",width:"100%",marginTop:8,padding:13,borderRadius:9,border:"1px solid #343956",background:"#0b1022",color:"#fff",outline:"none"}}/></label><label style={{display:"block",fontSize:11,color:"#aeb3c8",marginBottom:12}}>Sababu ya hatua (inahitajika)<textarea value={reason} onChange={e=>{setReason(e.target.value);setPendingConfirm(false);setResult(null)}} rows={3} maxLength={500} placeholder="Eleza sababu ya kusimamisha/kurejesha akaunti..." style={{display:"block",width:"100%",marginTop:8,padding:13,borderRadius:9,border:"1px solid #343956",background:"#0b1022",color:"#fff",outline:"none",resize:"vertical"}}/></label><p style={{fontSize:10,color:"#e5c77f"}}>Root Owner pekee. Akaunti yako na akaunti ya Root Owner haziwezi kusimamishwa. Kila hatua huandikwa kwenye audit log.</p></>}
        <button onClick={()=>void run()} disabled={busy||(command==="SCAN_LINK"&&!url.trim())||((command==="SUSPEND_USER"||command==="UNSUSPEND_USER")&&(!identifier.trim()||reason.trim().length<5))} style={{display:"inline-flex",alignItems:"center",justifyContent:"center",gap:9,padding:"12px 18px",border:0,borderRadius:9,background:"#7057df",color:"white",fontWeight:800,fontSize:11,opacity:busy?0.65:1}}>{busy?<Loader2 size={15}/>:<Bot size={15}/>} {busy?"RUNNING…":"RUN COMMAND"}</button>
        {error&&<p style={{display:"flex",alignItems:"center",gap:8,color:"#ff9bac",fontSize:12,marginTop:14}}><CircleAlert size={15}/>{error}</p>}
      </section>
      {result&&<section style={{marginTop:18,border:"1px solid #292e49",borderRadius:15,padding:20,background:"#101426"}}>
        <div style={{display:"flex",alignItems:"center",gap:9,marginBottom:16}}><CheckCircle2 size={19} color="#6edbb3"/><h2 style={{fontSize:17,margin:0}}>{result.title}</h2><span style={{marginLeft:"auto",fontSize:9,color:"#9da4bc"}}>{result.checkedAt?new Date(result.checkedAt).toLocaleString():"RESULT"}</span></div>
        {result.summary&&<p style={{fontSize:12,color:"#c3c7d7"}}>{result.summary}</p>}
        {result.target&&<div style={{padding:14,borderRadius:11,background:"#ffffff08",border:"1px solid #343956",margin:"12px 0"}}><div style={{fontSize:9,letterSpacing:1.2,color:"#9d8bff",fontWeight:800,marginBottom:8}}>TARGET ACCOUNT</div><b style={{fontSize:14}}>{result.target.name}</b><p style={{fontSize:11,color:"#aeb3c8",margin:"4px 0"}}>{result.target.email} · {result.target.nexusId}</p><p style={{fontSize:10,color:"#aeb3c8",margin:0}}>Role: {result.target.role}</p>{result.reason&&<p style={{fontSize:11,color:"#e5c77f",marginBottom:0}}>Reason: {result.reason}</p>}</div>}
        {pendingConfirm&&<div style={{border:"1px solid #a47a36",background:"#34281255",borderRadius:11,padding:14,marginTop:14}}><b style={{fontSize:12,color:"#f0c36d"}}>Final confirmation required</b><p style={{fontSize:11,color:"#d5c8a8"}}>Hakiki utambulisho wa akaunti hapo juu. Hatua hii itabadilisha access ya akaunti moja.</p><div style={{display:"flex",gap:9,flexWrap:"wrap"}}><button onClick={()=>void confirmAccountAction()} disabled={busy} style={{padding:"11px 16px",border:0,borderRadius:8,background:"#b34c61",color:"#fff",fontWeight:800,fontSize:11}}>{busy?"PROCESSING…":command==="SUSPEND_USER"?"CONFIRM SUSPENSION":"CONFIRM RESTORE"}</button><button onClick={()=>{setPendingConfirm(false);setResult(null)}} disabled={busy} style={{padding:"11px 16px",border:"1px solid #444b67",borderRadius:8,background:"transparent",color:"#d4d7e5",fontWeight:700,fontSize:11}}>CANCEL</button></div></div>}
        {result.checks?.map(c=><div key={c.name} style={{display:"flex",gap:12,alignItems:"flex-start",padding:"12px 0",borderTop:"1px solid #252a42"}}><CheckCircle2 size={16} color={tone(c.status)}/><div><b style={{fontSize:12}}>{c.name}</b><p style={{fontSize:11,color:"#9ba2ba",margin:"4px 0 0"}}>{c.detail}</p></div><b style={{marginLeft:"auto",fontSize:9,color:tone(c.status)}}>{c.status}</b></div>)}
        {result.verdict&&<div style={{display:"flex",gap:14,alignItems:"center",padding:14,borderRadius:11,background:"#ffffff08",marginBottom:12}}><Link2 size={22} color="#a99aff"/><div><div style={{fontSize:10,color:"#9298b2"}}>{result.host||"Invalid URL"}</div><b style={{fontSize:15,color:tone(result.verdict)}}>{result.verdict.replace("_"," ")} · risk score {result.score}/100</b></div></div>}
        {result.reasons?.map((r,i)=><p key={i} style={{fontSize:11,color:"#c4c8d8",margin:"8px 0"}}>• {r}</p>)}
        {result.items?.map(x=><p key={x} style={{fontSize:12,color:"#c4c8d8"}}>• {x}</p>)}
        {result.latencyMs!==undefined&&<p style={{fontSize:10,color:"#8f96b0",marginTop:14}}>Completed in {result.latencyMs} ms. · Database diagnostics only; external services and background workers are not yet monitored.</p>}
        {result.verdict&&<p style={{fontSize:10,color:"#e5c77f",marginTop:14}}>Important: this is a local heuristic scan, not a live threat-intelligence lookup. Do not treat LOW RISK as a guarantee of safety. The bot does not open or fetch the submitted link.</p>}
      </section>}
      <footer style={{display:"flex",gap:8,alignItems:"center",marginTop:22,color:"#737b98",fontSize:10}}><ShieldCheck size={14}/> NEXUS ADMIN BOT · Read-only intelligence checks · Audit logged</footer>
    </div>
  </main>;
}
