"use client";
import {useCallback,useEffect,useMemo,useRef,useState} from "react";
import {MessageCircle,Search,Send,ArrowLeft,Plus,Users,CheckCheck,Video,Phone,MoreVertical,MessageSquareText,CircleDashed,PhoneCall,UsersRound,Contact as ContactIcon,Trash2,UserPlus,Mic,Square,Trash} from "lucide-react";
import MessengerExtras from "@/components/messenger-extras";
import PushNotifications from "@/components/push-notifications";
type Person={id:string;name:string;nexusId?:string;avatarUrl:string|null;university?:string|null;course?:string|null;online?:boolean;lastSeenAt?:string|null};
type Message={id:string;body:string;messageType?:"text"|"audio";mediaUrl?:string|null;createdAt:string;sender:{id:string;name:string;avatarUrl:string|null};replyTo?:{id:string;body:string;sender:{id:string;name:string}}|null;reactions?:{emoji:string;userId:string}[];editedAt?:string|null;deliveredAt?:string|null;isDeleted?:boolean;deliveryState?:"pending"};
const reactionOptions=["👍","❤️","😂","😮","😢","🙏"] as const;
type Conversation={id:string;isGroup:boolean;title:string|null;updatedAt:string;otherUsers:Person[];lastMessage:Message|null;unreadCount?:number};
type SavedContact={id:string;name:string;phone:string;createdAt:string};

async function readJsonResponse(response:Response):Promise<any>{
 const raw=await response.text();
 if(!raw.trim())throw new Error(`Server returned an empty response (HTTP ${response.status}). Refresh and try again.`);
 try{return JSON.parse(raw)}catch{throw new Error(`Server returned an invalid response (HTTP ${response.status}). Please refresh and try again.`)}
}
function presenceLabel(person?:Person){if(!person)return "Campus conversation";if(person.online)return "Active now";if(!person.lastSeenAt)return "Offline";const mins=Math.max(1,Math.floor((Date.now()-new Date(person.lastSeenAt).getTime())/60000));return mins<60?`Active ${mins}m ago`:`Last active ${new Date(person.lastSeenAt).toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"})}`;}
export default function CampusMessenger({currentUser}:{currentUser:{id?:string;name:string}}){
 const [conversations,setConversations]=useState<Conversation[]>([]);
 const [users,setUsers]=useState<Person[]>([]);
 const [myNexusId,setMyNexusId]=useState("");
 const [incomingRequests,setIncomingRequests]=useState<Conversation[]>([]);
 const [outgoingRequests,setOutgoingRequests]=useState<Conversation[]>([]);
 const [query,setQuery]=useState("");
 const [selected,setSelected]=useState<Conversation|null>(null);
 const [messages,setMessages]=useState<Message[]>([]);
 const [peerReadAt,setPeerReadAt]=useState<string|null>(null);
 const [draft,setDraft]=useState("");
 const [replyingTo,setReplyingTo]=useState<Message|null>(null);
 const [editingMessageId,setEditingMessageId]=useState<string|null>(null);
 const [messageMenuId,setMessageMenuId]=useState<string|null>(null);
 const messageHoldTimer=useRef<ReturnType<typeof setTimeout>|null>(null);
 const [loading,setLoading]=useState(true);
 const [sending,setSending]=useState(false);
 const [recording,setRecording]=useState(false);
 const [recordSeconds,setRecordSeconds]=useState(0);
 const [voiceBlob,setVoiceBlob]=useState<Blob|null>(null);
 const [voicePreview,setVoicePreview]=useState("");
 const recorderRef=useRef<MediaRecorder|null>(null);
 const streamRef=useRef<MediaStream|null>(null);
 const recordTimerRef=useRef<ReturnType<typeof setInterval>|null>(null);
 const [error,setError]=useState("");
 const [mobileChat,setMobileChat]=useState(false);
 const [activeTab,setActiveTab]=useState<"chats"|"updates"|"communities"|"calls"|"contacts">("chats");
 const [contacts,setContacts]=useState<SavedContact[]>([]);
 const [contactName,setContactName]=useState("");
 const [contactPhone,setContactPhone]=useState("");
 const [contactSearch,setContactSearch]=useState("");
 const [contactBusy,setContactBusy]=useState(false);
 const [contactError,setContactError]=useState("");
 const messagesViewport=useRef<HTMLDivElement>(null);
 useEffect(()=>()=>{if(recordTimerRef.current)clearInterval(recordTimerRef.current);streamRef.current?.getTracks().forEach(track=>track.stop());if(voicePreview)URL.revokeObjectURL(voicePreview);},[voicePreview]);
 const shouldStickToBottom=useRef(true);
 const activeConversationId=useRef<string|null>(null);
 const pendingTextSendRef=useRef<{conversationId:string;body:string;clientMessageId:string}|null>(null);
 const messageRequests=useRef(new Set<string>());
 const activeName=useMemo(()=>selected?.title||selected?.otherUsers.map(x=>x.name).join(", ")||"Conversation",[selected]);
 const load=useCallback(async()=>{
  try{const r=await fetch("/api/messenger"+(query.trim()?"?q="+encodeURIComponent(query.trim()):""),{cache:"no-store"});const d=await readJsonResponse(r);if(!r.ok)throw new Error(d.error||"Could not load messages.");setMyNexusId(d.myNexusId||"");setConversations(d.conversations||[]);setIncomingRequests(d.incomingRequests||[]);setOutgoingRequests(d.outgoingRequests||[]);setUsers(d.users||[]);setSelected(previous=>previous?((d.conversations||[]).find((item:Conversation)=>item.id===previous.id)||previous):null);}
  catch(e){setError(e instanceof Error?e.message:"Messenger unavailable.");}finally{setLoading(false);}
 },[query]);
 useEffect(()=>{const t=window.setTimeout(()=>void load(),250);return()=>window.clearTimeout(t)},[load]);
 const loadContacts=useCallback(async()=>{try{const r=await fetch("/api/messenger/contacts",{cache:"no-store"});const d=await readJsonResponse(r);if(!r.ok)throw new Error(d.error||"Contacts hazikuweza kupakiwa.");setContacts(d.contacts||[]);}catch(e){setContactError(e instanceof Error?e.message:"Contacts hazikuweza kupakiwa.");}},[]);
 useEffect(()=>{if(activeTab==="contacts")void loadContacts();},[activeTab,loadContacts]);
 async function saveContact(e:React.FormEvent){e.preventDefault();if(contactBusy)return;setContactBusy(true);setContactError("");try{const r=await fetch("/api/messenger/contacts",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({name:contactName,phone:contactPhone})});const d=await readJsonResponse(r);if(!r.ok)throw new Error(d.error||"Namba haijahifadhiwa.");setContacts(v=>[d.contact,...v.filter(x=>x.id!==d.contact.id)].sort((a,b)=>a.name.localeCompare(b.name)));setContactName("");setContactPhone("");}catch(e){setContactError(e instanceof Error?e.message:"Namba haijahifadhiwa.");}finally{setContactBusy(false);}}
 async function deleteContact(id:string){if(!window.confirm("Futa contact hii?"))return;try{const r=await fetch("/api/messenger/contacts?id="+encodeURIComponent(id),{method:"DELETE"});const d=await readJsonResponse(r);if(!r.ok)throw new Error(d.error||"Contact haikufutika.");setContacts(v=>v.filter(x=>x.id!==id));}catch(e){setContactError(e instanceof Error?e.message:"Contact haikufutika.");}}
 useEffect(()=>{const refresh=()=>{if(document.visibilityState==="visible")void load();};const t=window.setInterval(refresh,3000);window.addEventListener("focus",refresh);document.addEventListener("visibilitychange",refresh);return()=>{window.clearInterval(t);window.removeEventListener("focus",refresh);document.removeEventListener("visibilitychange",refresh);}},[load]);
 const messagesRef=useRef<Message[]>([]);
 useEffect(()=>{messagesRef.current=messages;},[messages]);
 const loadMessages=useCallback(async(id:string,incremental=false)=>{
  if(messageRequests.current.has(id))return;
  messageRequests.current.add(id);
  try{
   const last=incremental?messagesRef.current.filter(m=>!m.deliveryState).slice(-1)[0]:undefined;
   const cursor=last?.id;
   const url="/api/messenger/"+id+"/messages"+(cursor?"?after="+encodeURIComponent(cursor):"");
   const r=await fetch(url,{cache:"no-store"});
   const d=await readJsonResponse(r);
   if(r.ok&&activeConversationId.current===id){
    if(incremental){
     setMessages(current=>{
      const byId=new Map(current.map(m=>[m.id,m]));
      for(const message of d.messages||[])byId.set(message.id,message);
      return [...byId.values()].sort((x,y)=>new Date(x.createdAt).getTime()-new Date(y.createdAt).getTime());
     });
    }else setMessages(d.messages||[]);
    setPeerReadAt(d.peerReadAt||null);
   }
  }catch{/* transient connection issue */ }
  finally{messageRequests.current.delete(id);}
 },[]);
 useEffect(()=>{
  if(!selected){activeConversationId.current=null;return;}
  const conversationId=selected.id;
  activeConversationId.current=conversationId;
  shouldStickToBottom.current=true;
  setMessages([]);
  setPeerReadAt(null);
  void loadMessages(conversationId);
  const syncVisibleConversation=()=>{
   if(document.visibilityState==="visible")void loadMessages(conversationId,true);
  };
  const t=window.setInterval(syncVisibleConversation,5000);
  document.addEventListener("visibilitychange",syncVisibleConversation);
  return()=>{
   window.clearInterval(t);
   document.removeEventListener("visibilitychange",syncVisibleConversation);
   if(activeConversationId.current===conversationId)activeConversationId.current=null;
  };
 },[selected?.id,loadMessages]);
 useEffect(()=>{const viewport=messagesViewport.current;if(viewport&&shouldStickToBottom.current)viewport.scrollTop=viewport.scrollHeight;},[messages]);
 async function startChat(person:Person){
  setError("");try{const r=await fetch("/api/messenger",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({recipientId:person.id})});const d=await readJsonResponse(r);if(!r.ok)throw new Error(d.error||"Could not start chat.");await load();setQuery("");if(d.pending){setError("Ombi la mazungumzo limetumwa. Subiri mwanafunzi mwingine akubali.");return;}const conversation:Conversation={id:d.conversationId,isGroup:false,title:null,updatedAt:new Date().toISOString(),otherUsers:[person],lastMessage:null};setSelected(conversation);setMessages([]);setMobileChat(true);}
  catch(e){setError(e instanceof Error?e.message:"Could not send request.");}
 }
 async function respondToRequest(id:string,action:"accept"|"decline"){
  setError("");try{const r=await fetch("/api/messenger/"+id+"/request",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action})});const d=await readJsonResponse(r);if(!r.ok)throw new Error(d.error||"Could not update request.");await load();if(action==="accept"){const c=(d.conversation||incomingRequests.find(x=>x.id===id));if(c){setSelected(c);setMessages([]);setMobileChat(true);}}}
  catch(e){setError(e instanceof Error?e.message:"Could not update request.");}
 }
 async function startCall(mode:"voice"|"video"){
  if(!selected||selected.isGroup)return;
  const room="NEXUS-"+selected.id.replace(/[^a-zA-Z0-9-]/g,"");
  const base="https://meet.jit.si/"+encodeURIComponent(room);
  const callUrl=mode==="voice"?base+"#config.startWithVideoMuted=true&config.startAudioOnly=true":base;
  // Open immediately from the tap so the browser does not block the call window.
  window.open(callUrl,"_blank","noopener,noreferrer");
  const invitation=(mode==="voice"?"📞 Voice call invitation: ":"📹 Video call invitation: ")+callUrl;
  try{
   const r=await fetch("/api/messenger/"+selected.id+"/messages",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({body:invitation})});
   const d=await readJsonResponse(r);
   if(!r.ok)throw new Error(d.error||"Could not send call invitation.");
   setMessages(v=>[...v,d.message]);
   void load();
  }catch(e){setError(e instanceof Error?e.message:"Could not send call invitation.");}
 }
 async function toggleReaction(messageId:string,emoji:string){
  if(!selected)return;
  try{
   const r=await fetch("/api/messenger/"+selected.id+"/reactions",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({messageId,emoji})});
   const d=await readJsonResponse(r);
   if(!r.ok)throw new Error(d.error||"Reaction haikuhifadhiwa.");
   void loadMessages(selected.id);
  }catch(e){setError(e instanceof Error?e.message:"Reaction haikuhifadhiwa.");}
 }

 async function updateMessage(message:Message,action:"edit"|"delete"){
  if(!selected||message.sender.id!==currentUser.id||message.isDeleted)return;
  if(action==="delete"&&!window.confirm("Delete this message for everyone?"))return;
  const body=action==="edit"?window.prompt("Edit your message:",message.body):null;
  if(action==="edit"&&(body===null||!body.trim()||body.trim()===message.body))return;
  setEditingMessageId(message.id);setError("");
  try{
   const r=await fetch("/api/messenger/"+selected.id+"/messages",{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify(action==="edit"?{action,messageId:message.id,body:body!.trim()}:{action,messageId:message.id})});
   const d=await readJsonResponse(r);if(!r.ok)throw new Error(d.error||"Could not update message.");
   setMessages(v=>v.map(item=>item.id===message.id?d.message:item));
  }catch(e){setError(e instanceof Error?e.message:"Could not update message.");}
  finally{setEditingMessageId(null);}
 }
 async function startVoiceRecording(){
  if(recording||sending||voiceBlob)return;
  setError("");
  try{
   if(!navigator.mediaDevices?.getUserMedia||typeof MediaRecorder==="undefined")throw new Error("Voice recording is not supported in this browser. Use the installed NEXUS app or a recent Chrome browser.");
   const stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true}});
   streamRef.current=stream;
   const mime=["audio/webm;codecs=opus","audio/ogg;codecs=opus","audio/mp4"].find(type=>MediaRecorder.isTypeSupported(type));
   const recorder=new MediaRecorder(stream,mime?{mimeType:mime}:undefined);
   const chunks:BlobPart[]=[];
   recorder.ondataavailable=event=>{if(event.data.size)chunks.push(event.data)};
   recorder.onstop=()=>{
    const blob=new Blob(chunks,{type:recorder.mimeType||"audio/webm"});
    stream.getTracks().forEach(track=>track.stop());
    if(blob.size>10*1024*1024){setError("Voice note is larger than 10 MB. Record a shorter note.");}else if(blob.size){setVoiceBlob(blob);setVoicePreview(URL.createObjectURL(blob));}
    setRecording(false);
    if(recordTimerRef.current){clearInterval(recordTimerRef.current);recordTimerRef.current=null;}
   };
   recorderRef.current=recorder;recorder.start(250);setRecording(true);setRecordSeconds(0);
   recordTimerRef.current=setInterval(()=>setRecordSeconds(v=>{if(v>=299){window.setTimeout(()=>stopVoiceRecording(),0);return 300;}return v+1}),1000);
  }catch(e){streamRef.current?.getTracks().forEach(track=>track.stop());streamRef.current=null;setRecording(false);setError(e instanceof Error?e.message:"Could not access microphone. Check microphone permission.");}
 }
 function stopVoiceRecording(){if(recorderRef.current&&recorderRef.current.state!=="inactive")recorderRef.current.stop();else{streamRef.current?.getTracks().forEach(track=>track.stop());setRecording(false);}}
 function discardVoiceNote(){if(recording)stopVoiceRecording();setVoiceBlob(null);if(voicePreview)URL.revokeObjectURL(voicePreview);setVoicePreview("");setRecordSeconds(0);}
 async function sendVoiceNote(){
  if(!selected||!voiceBlob||sending)return;
  setSending(true);setError("");
  try{
   const sigResponse=await fetch("/api/social/media-signature",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({resourceType:"audio",folder:"campus-audio"})});
   const sig=await readJsonResponse(sigResponse);if(!sigResponse.ok)throw new Error(sig.error||"Voice-note storage is not configured.");
   const form=new FormData();form.append("file",voiceBlob,"voice-note."+((voiceBlob.type.includes("mp4"))?"m4a":voiceBlob.type.includes("ogg")?"ogg":"webm"));form.append("api_key",sig.apiKey);form.append("timestamp",String(sig.timestamp));form.append("folder",sig.folder);form.append("signature",sig.signature);
   const uploadedResponse=await fetch("https://api.cloudinary.com/v1_1/"+sig.cloudName+"/"+sig.resourceType+"/upload",{method:"POST",body:form});
   const uploaded=await readJsonResponse(uploadedResponse);if(!uploadedResponse.ok)throw new Error(uploaded.error?.message||"Voice note upload failed.");
   const r=await fetch("/api/messenger/"+selected.id+"/messages",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({body:"",messageType:"audio",mediaUrl:uploaded.secure_url})});
   const d=await readJsonResponse(r);if(!r.ok)throw new Error(d.error||"Voice note could not be sent.");
   setMessages(v=>[...v,d.message]);discardVoiceNote();void load();
  }catch(e){setError(e instanceof Error?e.message:"Voice note could not be sent.");}finally{setSending(false);}
 }
 async function sendMessage(e:React.FormEvent){
  e.preventDefault();
  const conversationId=selected?.id;
  const body=draft.trim();
  if(!conversationId||!body||sending)return;
  const replyTarget=replyingTo;
  let attempt=pendingTextSendRef.current;
  if(!attempt||attempt.conversationId!==conversationId||attempt.body!==body){attempt={conversationId,body,clientMessageId:crypto.randomUUID()};pendingTextSendRef.current=attempt;}
  const optimisticId="pending-"+attempt.clientMessageId;
  const optimistic:Message={id:optimisticId,body,createdAt:new Date().toISOString(),sender:{id:currentUser.id||"current-user",name:currentUser.name,avatarUrl:null},replyTo:replyTarget?{id:replyTarget.id,body:replyTarget.body,sender:{id:replyTarget.sender.id,name:replyTarget.sender.name}}:null,reactions:[],deliveryState:"pending"};
  setSending(true);setError("");
  setMessages(v=>[...v,optimistic]);
  setDraft("");setReplyingTo(null);
  try{
   const r=await fetch("/api/messenger/"+conversationId+"/messages",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({body,replyToId:replyTarget?.id||null,clientMessageId:attempt.clientMessageId})});
   const d=await readJsonResponse(r);
   if(!r.ok)throw new Error(d.error||"Message not sent.");
   pendingTextSendRef.current=null;
   if(activeConversationId.current===conversationId)setMessages(v=>v.map(item=>item.id===optimisticId?d.message:item));
   void load();
  }catch(e){
   if(activeConversationId.current===conversationId){
    setMessages(v=>v.filter(item=>item.id!==optimisticId));
    setDraft(current=>current||body);
    setError(e instanceof Error?e.message:"Message not sent.");
   }
  }finally{setSending(false);}
 }
 return <section className="campus-messenger">
  <header className="messenger-facebook-heading"><div className="messenger-brand"><h2>NEXUS</h2><span>Messenger</span></div><div className="messenger-top-actions"><PushNotifications/><button type="button" aria-label="Search chats" onClick={()=>document.querySelector<HTMLInputElement>(".messenger-search input")?.focus()}><Search size={21}/></button><button type="button" aria-label="More options" title={"Your NEXUS ID: "+myNexusId}><MoreVertical size={22}/></button></div></header>
  {error&&<p className="messenger-error">{error}</p>}
  <div className={"messenger-layout"+(selected?"":" messenger-no-selection")+(mobileChat?" mobile-chat-open":"")}>
   <aside className={mobileChat?"messenger-sidebar hide-mobile":"messenger-sidebar"}>
    <div className="messenger-tabs" role="tablist" aria-label="Messenger sections"><button type="button" role="tab" aria-selected={activeTab==="chats"} className={activeTab==="chats"?"active":""} onClick={()=>setActiveTab("chats")}>CHATS</button><button type="button" role="tab" aria-selected={activeTab==="updates"} className={activeTab==="updates"?"active":""} onClick={()=>setActiveTab("updates")}>UPDATES</button><button type="button" role="tab" aria-selected={activeTab==="communities"} className={activeTab==="communities"?"active":""} onClick={()=>setActiveTab("communities")}>COMMUNITIES</button><button type="button" role="tab" aria-selected={activeTab==="calls"} className={activeTab==="calls"?"active":""} onClick={()=>setActiveTab("calls")}>CALLS</button><button type="button" role="tab" aria-selected={activeTab==="contacts"} className={activeTab==="contacts"?"active":""} onClick={()=>setActiveTab("contacts")}>CONTACTS</button></div><div className="messenger-search"><Search size={17}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search chats or students"/></div>
    {query.trim().length>=2&&users.length>0&&<div className="messenger-search-results"><small>STUDENTS · START CHAT</small>{users.map(p=>{const sent=outgoingRequests.some(x=>x.otherUsers.some(y=>y.id===p.id));return <button key={p.id} onClick={()=>!sent&&void startChat(p)} disabled={sent}><span className="messenger-avatar">{p.avatarUrl?<img src={p.avatarUrl} alt=""/>:p.name.slice(0,1)}<i className={p.online?"is-online":""}/></span><span><b>{p.name}</b><small>{p.nexusId||"NEXUS member"} · {p.online?"Active now":([p.course,p.university].filter(Boolean).join(" · ")||presenceLabel(p))}</small></span>{sent?<small>Request sent</small>:<Plus size={16}/>}</button>})}</div>}
    {incomingRequests.length>0&&<div className="messenger-search-results"><small>MESSAGE REQUESTS · {incomingRequests.length}</small>{incomingRequests.map(c=>{const p=c.otherUsers[0];return <div className="messenger-request-card" key={c.id}><b>{p?.name||"Student"}</b><small>Wants to start a private chat</small><div><button onClick={()=>void respondToRequest(c.id,"accept")}>Accept</button><button onClick={()=>void respondToRequest(c.id,"decline")}>Decline</button></div></div>})}</div>}
    {activeTab==="chats"&&<>{outgoingRequests.length>0&&<div className="messenger-list-heading"><b>Requests sent</b><small>{outgoingRequests.length}</small></div>}
    <div className="messenger-list-heading"><b>All chats</b><small>{conversations.length}</small></div>
    {loading?<p className="messenger-empty">Loading conversations…</p>:conversations.length===0?<p className="messenger-empty">No chats yet. Tap + to find a student and start a conversation.</p>:conversations.map(c=>{const name=c.title||c.otherUsers.map(x=>x.name).join(", ")||"Campus chat";return <button key={c.id} className={"messenger-conversation "+(selected?.id===c.id?"active":"")} onClick={()=>{setConversations(items=>items.map(item=>item.id===c.id?{...item,unreadCount:0}:item));setSelected(c);setMobileChat(true)}}><span className="messenger-avatar">{c.otherUsers[0]?.avatarUrl?<img src={c.otherUsers[0].avatarUrl} alt=""/>:name.slice(0,1)}<i className={c.otherUsers.some(x=>x.online)?"is-online":""}/></span><span className="messenger-conversation-copy"><b>{name}</b><small>{c.lastMessage?(c.lastMessage.messageType==="audio"?"🎤 Voice note":(c.lastMessage.body||"New message")):(c.otherUsers[0]?.online?<em className="messenger-list-online">● Active now</em>:presenceLabel(c.otherUsers[0]))}</small></span><span className="messenger-conversation-meta">{c.unreadCount? <b className="messenger-unread-badge" aria-label={`${c.unreadCount} unread messages`}>{c.unreadCount>99?"99+":c.unreadCount}</b>:null}<small className="messenger-time">{c.lastMessage?new Date(c.lastMessage.createdAt).toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"}):""}</small></span></button>})}</>}{activeTab!=="chats"&&(activeTab==="contacts"?<section className="messenger-contacts-panel"><div className="messenger-contacts-title"><div><small>YOUR ADDRESS BOOK</small><h3>Contacts</h3></div><span>{contacts.length}</span></div><form className="messenger-contact-form" onSubmit={saveContact}><input value={contactName} onChange={e=>setContactName(e.target.value)} placeholder="Jina la mtu" maxLength={100} required/><input value={contactPhone} onChange={e=>setContactPhone(e.target.value)} placeholder="Namba ya simu · 0712345678" inputMode="tel" maxLength={24} required/><button type="submit" disabled={contactBusy||!contactName.trim()||!contactPhone.trim()}>{contactBusy?"Inahifadhi…":<><UserPlus size={17}/> Hifadhi namba</>}</button></form>{contactError&&<p className="messenger-error">{contactError}</p>}<div className="messenger-contact-search"><Search size={16}/><input value={contactSearch} onChange={e=>setContactSearch(e.target.value)} placeholder="Tafuta contact"/></div><div className="messenger-contact-list">{contacts.filter(c=>(c.name+" "+c.phone).toLowerCase().includes(contactSearch.toLowerCase())).map(c=><div className="messenger-contact-row" key={c.id}><span className="messenger-contact-avatar">{c.name.slice(0,1).toUpperCase()}</span><span className="messenger-contact-copy"><b>{c.name}</b><small>{c.phone}</small></span><a href={"tel:"+c.phone} aria-label={"Piga "+c.name}><Phone size={17}/></a><button type="button" onClick={()=>void deleteContact(c.id)} aria-label={"Futa "+c.name}><Trash2 size={16}/></button></div>)}{contacts.length===0&&<div className="messenger-tab-empty"><ContactIcon size={28}/><b>Hakuna contacts bado</b><p>Hifadhi jina na namba ya simu ili uzipate hapa wakati wowote.</p></div>}</div></section>:<MessengerExtras tab={activeTab as "updates"|"communities"|"calls"} currentUserId={currentUser.id}/>)}<button type="button" className="messenger-fab" aria-label="Start a new chat" title="New chat" onClick={()=>{setActiveTab("chats");document.querySelector<HTMLInputElement>(".messenger-search input")?.focus()}}><MessageSquareText size={23}/></button><nav className="messenger-bottom-nav" aria-label="Messenger navigation"><button type="button" className={activeTab==="chats"?"active":""} onClick={()=>setActiveTab("chats")}><MessageCircle size={21}/><span>Chats</span></button><button type="button" className={activeTab==="updates"?"active":""} onClick={()=>setActiveTab("updates")}><CircleDashed size={21}/><span>Updates</span></button><button type="button" className={activeTab==="communities"?"active":""} onClick={()=>setActiveTab("communities")}><UsersRound size={21}/><span>Communities</span></button><button type="button" className={activeTab==="calls"?"active":""} onClick={()=>setActiveTab("calls")}><PhoneCall size={21}/><span>Calls</span></button><button type="button" className={activeTab==="contacts"?"active":""} onClick={()=>setActiveTab("contacts")}><ContactIcon size={21}/><span>Contacts</span></button></nav>
   </aside>
   <div className={mobileChat?"messenger-chat":"messenger-chat empty-chat"}>
    {selected?<><header className="messenger-chat-head"><button className="messenger-back" onClick={()=>setMobileChat(false)}><ArrowLeft size={18}/></button><span className="messenger-avatar">{selected.otherUsers[0]?.avatarUrl?<img src={selected.otherUsers[0].avatarUrl} alt=""/>:activeName.slice(0,1)}<i className={selected.otherUsers.some(x=>x.online)?"is-online":""}/></span><div className="messenger-head-copy"><b>{activeName}</b><small><i className={selected.otherUsers.some(x=>x.online)?"messenger-status-dot online":"messenger-status-dot"}/>{selected.isGroup?"Group conversation":presenceLabel(selected.otherUsers[0])}</small></div>{!selected.isGroup&&<><button type="button" className="messenger-video-call messenger-audio-call" onClick={()=>void startCall("voice")} aria-label="Start voice call" title="Voice call"><Phone size={18}/></button><button type="button" className="messenger-video-call" onClick={()=>void startCall("video")} aria-label="Start video call" title="Video call"><Video size={19}/></button></>}</header>
      <div className="messenger-messages" ref={messagesViewport} onScroll={e=>{const el=e.currentTarget;shouldStickToBottom.current=el.scrollHeight-el.scrollTop-el.clientHeight<120;}}>{messages.length===0?<div className="messenger-empty-chat"><MessageCircle size={28}/><b>Start a conversation</b><span>Say hello and make a new campus connection.</span></div>:messages.map(m=><div key={m.id} className={"messenger-bubble-row "+(m.sender.id===currentUser.id?"mine":"theirs")}><article className="messenger-bubble" onContextMenu={e=>{e.preventDefault();setMessageMenuId(m.id);}} onTouchStart={()=>{messageHoldTimer.current=setTimeout(()=>setMessageMenuId(m.id),520);}} onTouchEnd={()=>{if(messageHoldTimer.current)clearTimeout(messageHoldTimer.current);}} onTouchMove={()=>{if(messageHoldTimer.current)clearTimeout(messageHoldTimer.current);}}>{m.replyTo&&<div className="messenger-reply-quote"><b>{m.replyTo.sender.name}</b><span>{m.replyTo.body}</span></div>}{m.messageType==="audio"&&m.mediaUrl&&!m.isDeleted?<div className="messenger-voice-note"><div className="messenger-voice-note-label"><Mic size={15}/><span>Voice note</span></div><audio controls preload="metadata" src={m.mediaUrl}>Your browser does not support audio playback.</audio></div>:<p>{m.isDeleted?"This message was deleted":m.body.startsWith("📹 Video call invitation: https://meet.jit.si/")?<><span>📹 Video call invitation </span><a href={m.body.slice("📹 Video call invitation: ".length)} target="_blank" rel="noreferrer">Join video call</a></>:m.body.startsWith("📞 Voice call invitation: https://meet.jit.si/")?<><span>📞 Voice call invitation </span><a href={m.body.slice("📞 Voice call invitation: ".length)} target="_blank" rel="noreferrer">Join voice call</a></>:m.body}</p>}<small>{new Date(m.createdAt).toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"})} {m.editedAt&&!m.isDeleted&&<span> · edited</span>} {m.sender.id===currentUser.id&&(m.deliveryState==="pending"?<span className="messenger-receipt-label">Sending…</span>:<><CheckCheck size={12}/><span className="messenger-receipt-label">{peerReadAt&&new Date(peerReadAt).getTime()>=new Date(m.createdAt).getTime()?"Seen":m.deliveredAt?"Delivered":"Sent"}</span></>)}</small>{messageMenuId===m.id&&<><button type="button" className="messenger-menu-backdrop" aria-label="Close message options" onClick={()=>setMessageMenuId(null)}/><div className="messenger-message-actions"><button type="button" onClick={()=>{setReplyingTo(m);setMessageMenuId(null);}} disabled={!!m.isDeleted}>Reply</button><button type="button" onClick={()=>{void navigator.clipboard?.writeText(m.body);setMessageMenuId(null);}}>Copy</button>{m.sender.id===currentUser.id&&!m.isDeleted&&<>{m.messageType!=="audio"&&<button type="button" disabled={editingMessageId===m.id} onClick={()=>{setMessageMenuId(null);void updateMessage(m,"edit");}}>Edit</button>}<button type="button" disabled={editingMessageId===m.id} onClick={()=>{setMessageMenuId(null);void updateMessage(m,"delete");}}>Delete</button></>}</div></>}{!m.isDeleted&&<div className="messenger-reactions">{reactionOptions.map(emoji=>{const matches=(m.reactions||[]).filter(item=>item.emoji===emoji);const mine=matches.some(item=>item.userId===currentUser.id);return <button type="button" key={emoji} disabled={!!m.isDeleted} className={mine?"messenger-reaction is-reacted":"messenger-reaction"} onClick={()=>void toggleReaction(m.id,emoji)} aria-label={"React with "+emoji}>{emoji}{matches.length>0&&<span>{matches.length}</span>}</button>})}</div>}</article></div>)}</div>
      <form className="messenger-compose" onSubmit={sendMessage}>{replyingTo&&<div className="messenger-reply-composer"><span><b>Replying to {replyingTo.sender.name}</b><small>{replyingTo.messageType==="audio"?"🎤 Voice note":replyingTo.body}</small></span><button type="button" onClick={()=>setReplyingTo(null)} aria-label="Cancel reply">×</button></div>}{voicePreview&&<div className="messenger-voice-preview"><audio controls src={voicePreview}/><button type="button" onClick={discardVoiceNote} aria-label="Discard voice note"><Trash size={17}/></button><button type="button" onClick={()=>void sendVoiceNote()} disabled={sending}>{sending?"Sending…":"Send voice note"}</button></div>}{recording&&<div className="messenger-recording-indicator"><span className="messenger-recording-dot"/> Recording voice note · {Math.floor(recordSeconds/60)}:{String(recordSeconds%60).padStart(2,"0")}<button type="button" onClick={stopVoiceRecording}><Square size={14}/> Stop</button></div>}<textarea value={draft} onChange={e=>setDraft(e.target.value)} placeholder="Write a message…" maxLength={4000} rows={1}/><button type="button" className={recording?"messenger-mic-button is-recording":"messenger-mic-button"} onClick={recording?stopVoiceRecording:startVoiceRecording} disabled={sending||!!voiceBlob} aria-label={recording?"Stop voice recording":"Record voice note"} title="Voice note">{recording?<Square size={18}/>:<Mic size={19}/>}</button><button type="submit" disabled={!draft.trim()||sending}><Send size={18}/></button></form>
    </>:<div className="messenger-empty-chat"><MessageCircle size={28}/><b>Select a conversation</b><span>Your messages will appear here.</span></div>}
   </div>
  </div>
 </section>;
}
