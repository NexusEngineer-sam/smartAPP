"use client";
import { useEffect, useState } from "react";

const API = (process.env.NEXT_PUBLIC_API_URL || "").replace(/\/$/, "");
type Field = { [key: string]: string };
const empty: Field = { name:"",email:"",phone:"",jobTitle:"",avatarUrl:"",password:"",companyName:"CRYSTAL COLD WATER COMPANY",tagline:"",description:"",logoUrl:"",coverImageUrl:"",contactEmail:"",companyPhone:"",whatsapp:"",address:"Moshono, Arusha, Tanzania",openingHours:"",deliveryAreas:"",facebookUrl:"",instagramUrl:"",websiteUrl:"" };

export default function AdminConsole() {
 const [mode,setMode]=useState<"checking"|"setup"|"login"|"profile">("checking");
 const [data,setData]=useState<Field>(empty);
 const [message,setMessage]=useState("");
 const [busy,setBusy]=useState(false);
 const [role,setRole]=useState("");
 const set=(key:string,value:string)=>setData(v=>({...v,[key]:value}));
 async function request(path:string,method="GET",body?:unknown){
   const response=await fetch(API+path,{method,credentials:"include",headers:body?{"Content-Type":"application/json"}:undefined,body:body?JSON.stringify(body):undefined});
   const result=await response.json().catch(()=>({}));
   if(!response.ok)throw new Error(result.error||"Imeshindikana. Hakikisha API imewashwa.");
   return result;
 }
 useEffect(()=>{(async()=>{try{const s=await request("/api/admin/bootstrap");setMode(s.setupRequired?"setup":"login");}catch{setMode("login");}})();},[]);
 async function submit(e:React.FormEvent){e.preventDefault();setBusy(true);setMessage("");try{
   if(mode==="setup"){await request("/api/admin/bootstrap","POST",data);setRole("SUPER_ADMIN");await loadProfile();setMessage("Akaunti ya mmiliki imeundwa. Kamilisha wasifu wa kampuni.");}
   else if(mode==="login"){const r=await request("/api/auth/login","POST",{email:data.email,password:data.password});if(!r.user?.role||r.user.role==="CUSTOMER")throw new Error("Akaunti hii haina ruhusa za admin.");setRole(r.user.role);await loadProfile();}
   else {await request("/api/admin/profile","PUT",data);setMessage("Taarifa zimehifadhiwa.");}
 }catch(err){setMessage(err instanceof Error?err.message:"Hitilafu imetokea.");}finally{setBusy(false);}}
 async function loadProfile(){try{const r=await request("/api/admin/profile");setData(v=>({...v,name:r.user?.name||"",email:r.user?.email||"",phone:r.user?.phone||"",jobTitle:r.user?.jobTitle||"",avatarUrl:r.user?.avatarUrl||"",companyName:r.company?.companyName||empty.companyName,tagline:r.company?.tagline||"",description:r.company?.description||"",logoUrl:r.company?.logoUrl||"",coverImageUrl:r.company?.coverImageUrl||"",contactEmail:r.company?.contactEmail||"",companyPhone:r.company?.phone||"",whatsapp:r.company?.whatsapp||"",address:r.company?.address||empty.address,openingHours:r.company?.openingHours||"",deliveryAreas:r.company?.deliveryAreas||"",facebookUrl:r.company?.facebookUrl||"",instagramUrl:r.company?.instagramUrl||"",websiteUrl:r.company?.websiteUrl||""}));setMode("profile");}catch{setMode("login");}}
 useEffect(()=>{if(mode==="profile"&&!data.email)loadProfile();},[mode]);
 async function photo(key:string,file?:File){if(!file)return;if(file.size>700_000){setMessage("Picha iwe chini ya 700KB kwa sasa.");return;}const reader=new FileReader();reader.onload=()=>set(key,String(reader.result||""));reader.readAsDataURL(file);}
 const input=(label:string,key:string,type="text",placeholder="")=><label className="field">{label}<input type={type} value={data[key]||""} placeholder={placeholder} onChange={e=>set(key,e.target.value)} required={["name","email","phone","password","companyName"].includes(key)&&mode!=="profile"} disabled={key==="email"&&mode==="profile"}/></label>;
 const upload=(label:string,key:string)=><label className="field">{label}<input type="file" accept="image/*" onChange={e=>photo(key,e.target.files?.[0])}/>{data[key]&&<img className="preview" src={data[key]} alt={label}/>}</label>;
 if(mode==="checking")return <main className="auth"><p>Inafungua mfumo wa CRYSTAL ADMIN…</p></main>;
 return <main className="adminPage">
  <header className="topbar"><a className="brand" href="#"><span>◈</span><b>CRYSTAL</b><small>ADMIN CONSOLE</small></a><span>MANAGEMENT PORTAL</span></header>
  <section className="workspace">
   <aside className="intro"><p className="eyebrow">CRYSTAL COLD WATER COMPANY</p><h1>{mode==="setup"?"Anzisha akaunti ya mmiliki":mode==="login"?"Karibu tena":"Wasifu na taarifa za kampuni"}</h1><p>{mode==="setup"?"Msimamizi wa kwanza atasajili akaunti ya SUPER_ADMIN na kuweka taarifa rasmi za kampuni.":mode==="login"?"Ingia kwenye mfumo salama wa kusimamia uzalishaji, mauzo na usambazaji.":"Taarifa utakazohifadhi hapa ndizo zitakazotumika kwenye tovuti na sehemu za wateja."}</p><div className="location">MOSHONO · ARUSHA · TANZANIA</div></aside>
   <form className="panel" onSubmit={submit}>
    {mode==="setup"||mode==="login"?<>
     <h2>{mode==="setup"?"Usajili wa kwanza":"Ingia kwenye akaunti"}</h2>
     {mode==="setup"&&<>{input("Jina kamili","name")}{input("Cheo","jobTitle","text","Mfano: Managing Director")}{input("Namba ya simu","phone","tel")}{upload("Picha ya msimamizi","avatarUrl")}</>}
     {input("Email","email","email")}{input("Nenosiri (angalau herufi 12)","password","password")}
     <button disabled={busy}>{busy?"Inachakata…":mode==="setup"?"Fungua akaunti ya mmiliki":"Ingia"}</button>
     {mode==="login"&&<p className="hint">Akaunti ya kwanza ya kampuni huanzishwa hapa. Baada ya hapo, usajili wa wazi hufungwa.</p>}
    </>:<>
     <div className="panelHead"><div><h2>Company profile</h2><p>Jaza taarifa sahihi zitakazoonekana kwa wateja.</p></div><span>{role||"ADMIN"}</span></div>
     <h3>Wasifu wa msimamizi</h3><div className="fields">{input("Jina kamili","name")}{input("Cheo","jobTitle")}{input("Email ya akaunti","email","email")}{input("Simu ya msimamizi","phone","tel")}{upload("Picha ya wasifu","avatarUrl")}</div>
     <h3>Taarifa za kampuni</h3><div className="fields">{input("Jina la kampuni","companyName")}{input("Kauli mbiu","tagline")}{input("Email ya kampuni","contactEmail","email")}{input("Simu ya kampuni","companyPhone","tel")}{input("WhatsApp","whatsapp","tel")}{input("Anwani","address")}{input("Muda wa kazi","openingHours")}{input("Maeneo ya delivery","deliveryAreas")}{input("Facebook URL","facebookUrl","url")}{input("Instagram URL","instagramUrl","url")}{input("Website URL","websiteUrl","url")}</div>
     <label className="field">Maelezo ya kampuni<textarea value={data.description||""} onChange={e=>set("description",e.target.value)}/></label>
     <div className="fields">{upload("Logo ya kampuni","logoUrl")}{upload("Picha ya cover/kiwanda","coverImageUrl")}</div>
     <button disabled={busy}>{busy?"Inahifadhi…":"Hifadhi taarifa za kampuni"}</button>
    </>}
    {message&&<p className="message">{message}</p>}
   </form>
  </section>
  <footer>CRYSTAL COLD WATER COMPANY · SECURE ADMINISTRATION</footer>
 </main>;
}
