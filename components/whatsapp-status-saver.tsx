"use client";

import { useEffect, useRef, useState } from "react";
import { Download, Film, FolderOpen, ImagePlus, LoaderCircle, Trash2, ShieldCheck } from "lucide-react";

type SavedStatus = { id:string; name:string; type:"image"|"video"; savedAt:number; blob:Blob };
const DB_NAME = "nexus-status-vault";
const STORE_NAME = "saved-statuses";

function openVault():Promise<IDBDatabase>{
  return new Promise((resolve,reject)=>{
    const request=indexedDB.open(DB_NAME,1);
    request.onupgradeneeded=()=>{const db=request.result;if(!db.objectStoreNames.contains(STORE_NAME))db.createObjectStore(STORE_NAME,{keyPath:"id"});};
    request.onsuccess=()=>resolve(request.result);
    request.onerror=()=>reject(request.error||new Error("Hifadhi haikufunguka."));
  });
}
async function vaultRequest<T>(mode:IDBTransactionMode, action:(store:IDBObjectStore)=>IDBRequest<T>):Promise<T>{
  const db=await openVault();
  return new Promise((resolve,reject)=>{
    let result:T;
    let settled=false;
    const close=()=>{try{db.close();}catch{ /* already closed */ }};
    const fail=(reason:unknown)=>{if(settled)return;settled=true;close();reject(reason instanceof Error?reason:new Error("Hifadhi haikukamilika."));};
    try{
      const tx=db.transaction(STORE_NAME,mode);
      const request=action(tx.objectStore(STORE_NAME));
      request.onsuccess=()=>{result=request.result;};
      request.onerror=()=>fail(request.error||new Error("Kitendo kimeshindwa."));
      tx.oncomplete=()=>{if(settled)return;settled=true;close();resolve(result);};
      tx.onabort=()=>fail(tx.error||new Error("Muamala wa hifadhi umeghairiwa."));
      tx.onerror=()=>fail(tx.error||new Error("Hifadhi haikukamilika."));
    }catch(error){fail(error);}
  });
}

export default function WhatsAppStatusSaver(){
  const [items,setItems]=useState<SavedStatus[]>([]);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState("");
  const [error,setError]=useState("");
  const [preview,setPreview]=useState<SavedStatus|null>(null);
  const input=useRef<HTMLInputElement>(null);
  const [urls,setUrls]=useState<Record<string,string>>({});
  async function refresh(){
    try{const rows=await vaultRequest<SavedStatus[]>("readonly",store=>store.getAll());setItems(rows.sort((a,b)=>b.savedAt-a.savedAt));}
    catch(e){setError(e instanceof Error?e.message:"Imeshindwa kusoma Status Vault.");}
  }
  useEffect(()=>{void refresh();},[]);
  useEffect(()=>{
    const next:Record<string,string>={};
    for(const item of items)next[item.id]=URL.createObjectURL(item.blob);
    setUrls(next);
    return()=>Object.values(next).forEach(url=>URL.revokeObjectURL(url));
  },[items]);
  async function importFiles(files:FileList|null){
    if(!files?.length)return;
    setBusy(true);setError("");setMessage("");let saved=0;
    try{
      for(const file of Array.from(files)){
        const relativePath=(file as File & {webkitRelativePath?:string}).webkitRelativePath||"";
        const isStatusesFolder=relativePath.split("/").some(part=>part.toLowerCase()===".statuses");
        if(!relativePath || !isStatusesFolder)continue;
        const type=file.type.startsWith("video/")?"video":file.type.startsWith("image/")?"image":null;
        if(!type)continue;
        const max=type==="video"?100:20;if(file.size>max*1024*1024)continue;
        const row:SavedStatus={id:crypto.randomUUID(),name:file.name,type,savedAt:Date.now(),blob:file};
        await vaultRequest<IDBValidKey>("readwrite",store=>store.add(row));saved++;
      }
      await refresh();setMessage(saved?saved+" status zimehifadhiwa kwenye simu hii.":"Hakuna picha/video inayokubalika. Picha hadi 20 MB, video hadi 100 MB.");
      if(input.current)input.current.value="";
    }catch(e){setError(e instanceof Error?e.message:"Hifadhi imejaa au haipatikani. Jaribu faili chache.");}
    finally{setBusy(false);}
  }
  async function removeItem(item:SavedStatus){
    if(!window.confirm("Ufute status hii kwenye NEXUS Status Vault?"))return;
    try{await vaultRequest<undefined>("readwrite",store=>store.delete(item.id));setPreview(null);await refresh();setMessage("Status imefutwa.");}
    catch(e){setError(e instanceof Error?e.message:"Imeshindwa kufuta status.");}
  }
  function download(item:SavedStatus){
    const url=URL.createObjectURL(item.blob);const anchor=document.createElement("a");
    anchor.href=url;anchor.download=item.name||("nexus-status-"+item.id);document.body.appendChild(anchor);anchor.click();anchor.remove();
    window.setTimeout(()=>URL.revokeObjectURL(url),1500);
  }
  return <section style={{marginTop:22,padding:18,border:"1px solid #dbe5f2",borderRadius:16,background:"#fff",color:"#172033"}}>
    <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:12,flexWrap:"wrap"}}>
      <div><span style={{fontSize:10,fontWeight:800,letterSpacing:1.4,color:"#1877f2"}}>PERSONAL MEDIA VAULT</span><h3 style={{margin:"5px 0",fontSize:20}}>WhatsApp Status Saver</h3><p style={{margin:0,fontSize:12,color:"#64748b"}}>Hifadhi na uangalie picha/video ulizochagua kutoka WhatsApp.</p></div>
      <button type="button" onClick={()=>input.current?.click()} disabled={busy} style={{display:"inline-flex",alignItems:"center",gap:8,border:0,borderRadius:10,padding:"11px 14px",background:"#1877f2",color:"#fff",fontWeight:800,cursor:"pointer"}}>
        {busy?<LoaderCircle size={17}/>:<FolderOpen size={17}/>} {busy?"Inahifadhi…":"Chagua WhatsApp .Statuses"}
      </button>
      <input ref={input} type="file" hidden multiple accept="image/*,video/*" {...({webkitdirectory:"",directory:""} as React.InputHTMLAttributes<HTMLInputElement>)} onChange={e=>void importFiles(e.target.files)}/>
    </div>
    <div style={{marginTop:14,padding:12,borderRadius:10,background:"#f1f7ff",fontSize:12,color:"#36516f",lineHeight:1.6}}>
      <b style={{display:"inline-flex",alignItems:"center",gap:6}}><FolderOpen size={14}/> Chagua folda ya status pekee</b><br/>
      Kwenye WhatsApp fungua status kwanza. Kisha ruhusu Show hidden files kwenye File Manager na uchague folda WhatsApp/Media/.Statuses kwa kitufe hapo juu. NEXUS itahifadhi tu faili ambazo browser imethibitisha kuwa zimetoka ndani ya .Statuses; faili zisizo na relative path inayothibitisha folda hiyo zitarukwa. Kama Android haionyeshi folda hiyo, tumia njia ya kushare faili kwenda NEXUS pale mfumo wako unapoiunga mkono.
    </div>
    <div style={{display:"flex",alignItems:"center",gap:7,marginTop:12,fontSize:11,color:"#64748b"}}><ShieldCheck size={15}/> Faili zinabaki kwenye kifaa hiki tu; hazipandishwi kwenye seva wala kuonekana kwa watu wengine.</div>
    {message&&<p role="status" style={{fontSize:12,color:"#087443",margin:"10px 0 0"}}>{message}</p>}
    {error&&<p role="alert" style={{fontSize:12,color:"#b42318",margin:"10px 0 0"}}>{error}</p>}
    <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginTop:18,marginBottom:10}}><b style={{fontSize:13}}>Saved statuses</b><span style={{fontSize:11,color:"#64748b"}}>{items.length} files</span></div>
    {items.length===0?<div style={{padding:24,textAlign:"center",border:"1px dashed #cbd5e1",borderRadius:12,color:"#64748b",fontSize:12}}><ImagePlus size={25} style={{margin:"0 auto 8px"}}/><br/>Bado hakuna WhatsApp Status zilizohifadhiwa. Chagua folda ya .Statuses kuanza.</div>:
      <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(105px,1fr))",gap:9}}>
        {items.map(item=><button key={item.id} type="button" onClick={()=>setPreview(item)} style={{position:"relative",padding:0,overflow:"hidden",border:"1px solid #e2e8f0",borderRadius:10,background:"#f8fafc",aspectRatio:"3/4",cursor:"pointer",textAlign:"left"}}>
          {urls[item.id]&&(item.type==="video"?<video src={urls[item.id]} muted playsInline preload="metadata" style={{width:"100%",height:"100%",objectFit:"cover"}}/>:<img src={urls[item.id]} alt={item.name} loading="lazy" style={{width:"100%",height:"100%",objectFit:"cover"}}/>)}
          <span style={{position:"absolute",left:6,bottom:6,background:"#0f172acc",color:"#fff",borderRadius:6,padding:"4px 6px",fontSize:9,maxWidth:"90%",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{item.type==="video"?<Film size={10} style={{display:"inline",verticalAlign:"middle"}}/>:""} {item.name}</span>
        </button>)}
      </div>}
    {preview&&<div role="dialog" aria-modal="true" aria-label="Saved status preview" onClick={()=>setPreview(null)} style={{position:"fixed",inset:0,zIndex:10000,background:"#07111fee",display:"grid",placeItems:"center",padding:16}}>
      <div onClick={e=>e.stopPropagation()} style={{width:"min(100%,430px)",maxHeight:"90vh",background:"#fff",borderRadius:14,padding:12,display:"flex",flexDirection:"column",gap:10}}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:8}}><b style={{fontSize:13,overflow:"hidden",textOverflow:"ellipsis"}}>{preview.name}</b><button type="button" onClick={()=>setPreview(null)} style={{border:0,background:"#eef2f7",borderRadius:8,padding:"7px 10px"}}>Close</button></div>
        {urls[preview.id]&&(preview.type==="video"?<video src={urls[preview.id]} controls autoPlay playsInline style={{width:"100%",maxHeight:"68vh",objectFit:"contain",background:"#000"}}/>:<img src={urls[preview.id]} alt={preview.name} style={{width:"100%",maxHeight:"68vh",objectFit:"contain",background:"#0f172a"}}/>)}
        <div style={{display:"flex",gap:8}}><button type="button" onClick={()=>download(preview)} style={{flex:1,display:"inline-flex",justifyContent:"center",alignItems:"center",gap:7,border:0,borderRadius:9,padding:11,background:"#1877f2",color:"#fff",fontWeight:800}}><Download size={16}/> Download</button><button type="button" onClick={()=>void removeItem(preview)} style={{display:"inline-flex",alignItems:"center",gap:6,border:"1px solid #fecaca",borderRadius:9,padding:"11px",background:"#fff",color:"#b42318"}}><Trash2 size={16}/> Delete</button></div>
      </div>
    </div>}
  </section>;
}
