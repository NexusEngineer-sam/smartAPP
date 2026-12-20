"use client";
import {useCallback,useEffect,useMemo,useRef,useState} from "react";
import {MessageCircle,Search,Send,Copy,Check,ArrowLeft,Plus,Users,CheckCheck,Video,Phone,MoreVertical,MessageSquareText,CircleDashed,PhoneCall,UsersRound,Contact as ContactIcon,Trash2,UserPlus,Star,Paperclip,FileText,X,Mic,Square} from "lucide-react";
import MessengerExtras from "@/components/messenger-extras";
import CampusStories from "@/components/campus-stories";
type Person={id:string;name:string;nexusId?:string;avatarUrl:string|null;university?:string|null;course?:string|null;online?:boolean;lastSeenAt?:string|null};
type Message={id:string;body:string;mediaUrl?:string|null;mediaType?:string|null;mediaName?:string|null;mediaSize?:number|null;createdAt:string;sender:{id:string;name:string;avatarUrl:string|null};replyTo?:{id:string;body:string;sender:{id:string;name:string}}|null;reactions?:{emoji:string;userId:string}[];editedAt?:string|null;deliveredAt?:string|null;isDeleted?:boolean};
const reactionOptions=["👍","❤️","😂","😮","😢","🙏"] as const;
type Conversation={id:string;isGroup:boolean;title:string|null;updatedAt:string;pinnedAt?:string|null;archivedAt?:string|null;notificationsMuted?:boolean;otherUsers:Person[];lastMessage:Message|null;unreadCount?:number};
type SavedContact={id:string;name:string;phone:string;createdAt:string};

async function readJsonResponse(response:Response):Promise<any>{
 const raw=await response.text();
 if(!raw.trim())throw new Error(`Server returned an empty response (HTTP ${response.status}). Refresh and try again.`);
 try{return JSON.parse(raw)}catch{throw new Error(`Server returned an invalid response (HTTP ${response.status}). Please refresh and try again.`)}
}
function presenceLabel(person?:Person){if(!person)return "Campus conversation";if(person.online)return "Active now";if(!person.lastSeenAt)return "Offline";const mins=Math.max(1,Math.floor((Date.now()-new Date(person.lastSeenAt).getTime())/60000));return mins<60?`Active ${mins}m ago`:`Last active ${new Date(person.lastSeenAt).toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"})}`;}
export default function CampusMessenger({currentUser}:{currentUser:{id?:string;name:string}}){
 const [conversations,setConversations]=useState<Conversation[]>([]);
 const [archivedConversations,setArchivedConversations]=useState<Conversation[]>([]);
 const [showArchived,setShowArchived]=useState(false);
 const [users,setUsers]=useState<Person[]>([]);
 const [myNexusId,setMyNexusId]=useState("");
 const [incomingRequests,setIncomingRequests]=useState<Conversation[]>([]);
 const [outgoingRequests,setOutgoingRequests]=useState<Conversation[]>([]);
 const [query,setQuery]=useState("");
 const [selected,setSelected]=useState<Conversation|null>(null);
 const [messages,setMessages]=useState<Message[]>([]);
 const [starredMessageIds,setStarredMessageIds]=useState<string[]>([]);
 const [messageTtlSeconds,setMessageTtlSeconds]=useState(0);
 const [peerReadAt,setPeerReadAt]=useState<string|null>(null);
 const [draft,setDraft]=useState("");
 const [attachment,setAttachment]=useState<File|null>(null);
 const [attachmentPreview,setAttachmentPreview]=useState("");
 const [attachmentBusy,setAttachmentBusy]=useState(false);
 const attachmentInput=useRef<HTMLInputElement>(null);
 const recorderRef=useRef<MediaRecorder|null>(null);
 const recorderStreamRef=useRef<MediaStream|null>(null);
 const recorderChunksRef=useRef<Blob[]>([]);
 const discardRecordingRef=useRef(false);
 const recordingTimerRef=useRef<number|null>(null);
 const [recording,setRecording]=useState(false);
 const [recordingSeconds,setRecordingSeconds]=useState(0);
 const [replyingTo,setReplyingTo]=useState<Message|null>(null);
 const [editingMessageId,setEditingMessageId]=useState<string|null>(null);
 const [editDraft,setEditDraft]=useState("");
 const [loading,setLoading]=useState(true);
 const [sending,setSending]=useState(false);
 const [error,setError]=useState("");
 const [mobileChat,setMobileChat]=useState(false);
 const [activeTab,setActiveTab]=useState<"chats"|"updates"|"communities"|"calls"|"contacts">("chats");
 const [contacts,setContacts]=useState<SavedContact[]>([]);
 const [contactName,setContactName]=useState("");
 const [contactPhone,setContactPhone]=useState("");
 const [contactSearch,setContactSearch]=useState("");
 const [contactBusy,setContactBusy]=useState(false);
 const [groupDialogOpen,setGroupDialogOpen]=useState(false);
 const [groupTitle,setGroupTitle]=useState("");
 const [groupMemberIds,setGroupMemberIds]=useState("");
 const [groupCreating,setGroupCreating]=useState(false);
 const [groupInfoOpen,setGroupInfoOpen]=useState(false);
 const [groupEditTitle,setGroupEditTitle]=useState("");
 const [groupAddIds,setGroupAddIds]=useState("");
 const [groupActionBusy,setGroupActionBusy]=useState(false);
 const [forwardingMessage,setForwardingMessage]=useState<Message|null>(null);
 const [forwardingTo,setForwardingTo]=useState<string>("");
 const [forwardingBusy,setForwardingBusy]=useState(false);
 const [copiedMessageId,setCopiedMessageId]=useState<string|null>(null);
 const [messageSearchOpen,setMessageSearchOpen]=useState(false);
 const [messageSearch,setMessageSearch]=useState("");
 const [contactError,setContactError]=useState("");
 useEffect(()=>()=>{if(recordingTimerRef.current!==null)window.clearInterval(recordingTimerRef.current);discardRecordingRef.current=true;const activeRecorder=recorderRef.current;if(activeRecorder&&activeRecorder.state!=="inactive"){try{activeRecorder.stop();}catch{/* stream cleanup below remains authoritative */}}recorderStreamRef.current?.getTracks().forEach(track=>track.stop());recorderStreamRef.current=null;recorderRef.current=null;recorderChunksRef.current=[];},[]);
 const messagesViewport=useRef<HTMLDivElement>(null);
 const shouldStickToBottom=useRef(true);
 const activeConversationId=useRef<string|null>(null);
 const messageRequests=useRef(new Set<string>());
 const activeName=useMemo(()=>selected?.title||selected?.otherUsers.map(x=>x.name).join(", ")||"Conversation",[selected]);
 const visibleMessages=useMemo(()=>{const term=messageSearch.trim().toLocaleLowerCase();return term?messages.filter(message=>message.body.toLocaleLowerCase().includes(term)):messages;},[messages,messageSearch]);
 const displayedConversations=useMemo(()=>{const source=showArchived?archivedConversations:conversations;const term=query.trim().toLocaleLowerCase();return term?source.filter(c=>(c.title||c.otherUsers.map(x=>x.name).join(" ")).toLocaleLowerCase().includes(term)||(c.lastMessage?.body||"").toLocaleLowerCase().includes(term)):source;},[showArchived,archivedConversations,conversations,query]);
 const load=useCallback(async()=>{
  try{const r=await fetch("/api/messenger"+(query.trim()?"?q="+encodeURIComponent(query.trim()):""),{cache:"no-store"});const d=await readJsonResponse(r);if(!r.ok)throw new Error(d.error||"Could not load messages.");setMyNexusId(d.myNexusId||"");setConversations(d.conversations||[]);setArchivedConversations(d.archivedConversations||[]);setIncomingRequests(d.incomingRequests||[]);setOutgoingRequests(d.outgoingRequests||[]);setUsers(d.users||[]);setSelected(previous=>previous?((d.conversations||[]).find((item:Conversation)=>item.id===previous.id)||previous):null);}
  catch(e){setError(e instanceof Error?e.message:"Messenger unavailable.");}finally{setLoading(false);}
 },[query]);
 useEffect(()=>{const t=window.setTimeout(()=>void load(),250);return()=>window.clearTimeout(t)},[load]);
 const loadContacts=useCallback(async()=>{try{const r=await fetch("/api/messenger/contacts",{cache:"no-store"});const d=await readJsonResponse(r);if(!r.ok)throw new Error(d.error||"Contacts hazikuweza kupakiwa.");setContacts(d.contacts||[]);}catch(e){setContactError(e instanceof Error?e.message:"Contacts hazikuweza kupakiwa.");}},[]);
 useEffect(()=>{if(activeTab==="contacts")void loadContacts();},[activeTab,loadContacts]);
 async function saveContact(e:React.FormEvent){e.preventDefault();if(contactBusy)return;setContactBusy(true);setContactError("");try{const r=await fetch("/api/messenger/contacts",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({name:contactName,phone:contactPhone})});const d=await readJsonResponse(r);if(!r.ok)throw new Error(d.error||"Namba haijahifadhiwa.");setContacts(v=>[d.contact,...v.filter(x=>x.id!==d.contact.id)].sort((a,b)=>a.name.localeCompare(b.name)));setContactName("");setContactPhone("");}catch(e){setContactError(e instanceof Error?e.message:"Namba haijahifadhiwa.");}finally{setContactBusy(false);}}
 async function deleteContact(id:string){if(!window.confirm("Futa contact hii?"))return;try{const r=await fetch("/api/messenger/contacts?id="+encodeURIComponent(id),{method:"DELETE"});const d=await readJsonResponse(r);if(!r.ok)throw new Error(d.error||"Contact haikufutika.");setContacts(v=>v.filter(x=>x.id!==id));}catch(e){setContactError(e instanceof Error?e.message:"Contact haikufutika.");}}
 useEffect(()=>{const t=window.setInterval(()=>{if(document.visibilityState==="visible")void load();},15000);return()=>window.clearInterval(t)},[load]);
 const loadMessages=useCallback(async(id:string)=>{
  if(messageRequests.current.has(id))return;
  messageRequests.current.add(id);
  try{
   const r=await fetch("/api/messenger/"+id+"/messages",{cache:"no-store"});
   const d=await readJsonResponse(r);
   if(r.ok&&activeConversationId.current===id){setMessages(d.messages||[]);setStarredMessageIds(d.starredMessageIds||[]);setMessageTtlSeconds(d.messageTtlSeconds||0);setPeerReadAt(d.peerReadAt||null);}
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
  const t=window.setInterval(()=>void loadMessages(conversationId),5000);
  return()=>{
   window.clearInterval(t);
   if(activeConversationId.current===conversationId)activeConversationId.current=null;
  };
 },[selected?.id,loadMessages]);
 useEffect(()=>{const viewport=messagesViewport.current;if(viewport&&shouldStickToBottom.current)viewport.scrollTop=viewport.scrollHeight;},[messages]);
 async function updateDisappearingMessages(ttlSeconds:number){
  if(!selected)return;
  try{
   const r=await fetch("/api/messenger/preferences",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({conversationId:selected.id,action:"disappearing",ttlSeconds})});
   const d=await readJsonResponse(r);if(!r.ok)throw new Error(d.error||"Disappearing messages setting haijahifadhiwa.");
   setMessageTtlSeconds(d.messageTtlSeconds||0);
   setError(ttlSeconds?"Disappearing messages timer updated.":"Disappearing messages turned off.");
  }catch(e){setError(e instanceof Error?e.message:"Setting haijahifadhiwa.");}
 }
 async function updateChatPreference(conversation:Conversation,action:"archive"|"unarchive"|"mute"|"unmute"){
  try{
   const r=await fetch("/api/messenger/preferences",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({conversationId:conversation.id,action})});
   const d=await readJsonResponse(r);if(!r.ok)throw new Error(d.error||"Chat preference update failed.");
   const updated={...conversation,archivedAt:d.archivedAt||null,notificationsMuted:!!d.notificationsMuted};
   if(action==="archive"){setConversations(items=>items.filter(item=>item.id!==conversation.id));setArchivedConversations(items=>[updated,...items]);if(selected?.id===conversation.id){setSelected(null);setMobileChat(false);}}
   else if(action==="unarchive"){setArchivedConversations(items=>items.filter(item=>item.id!==conversation.id));setConversations(items=>[updated,...items].sort((a,b)=>{const ap=!!a.pinnedAt,bp=!!b.pinnedAt;return ap===bp?new Date(b.updatedAt).getTime()-new Date(a.updatedAt).getTime():ap?-1:1}));}
   else {const update=(items:Conversation[])=>items.map(item=>item.id===conversation.id?updated:item);setConversations(update);setArchivedConversations(update);if(selected?.id===conversation.id)setSelected(updated);}
  }catch(e){setError(e instanceof Error?e.message:"Chat preference update failed.");}
 }
 async function togglePinnedChat(conversation:Conversation){
  const pinned=!!conversation.pinnedAt;
  try{
   const r=await fetch("/api/messenger/pin",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({conversationId:conversation.id,pinned:!pinned})});
   const d=await readJsonResponse(r);
   if(!r.ok)throw new Error(d.error||"Chat haikuweza kubadilishwa.");
   setConversations(items=>items.map(item=>item.id===conversation.id?{...item,pinnedAt:d.pinnedAt||null}:item).sort((a,b)=>{const ap=!!a.pinnedAt,bp=!!b.pinnedAt;return ap===bp?new Date(b.updatedAt).getTime()-new Date(a.updatedAt).getTime():ap?-1:1}));
  }catch(e){setError(e instanceof Error?e.message:"Chat haikuweza kubadilishwa.");}
 }
 async function startChat(person:Person){
  setError("");try{const r=await fetch("/api/messenger",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({recipientId:person.id})});const d=await readJsonResponse(r);if(!r.ok)throw new Error(d.error||"Could not start chat.");await load();setQuery("");if(d.pending){setError("Ombi la mazungumzo limetumwa. Subiri mwanafunzi mwingine akubali.");return;}const conversation:Conversation={id:d.conversationId,isGroup:false,title:null,updatedAt:new Date().toISOString(),otherUsers:[person],lastMessage:null};setSelected(conversation);setMessages([]);setMobileChat(true);}
  catch(e){setError(e instanceof Error?e.message:"Could not send request.");}
 }
 async function respondToRequest(id:string,action:"accept"|"decline"){
  setError("");try{const r=await fetch("/api/messenger/"+id+"/request",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action})});const d=await readJsonResponse(r);if(!r.ok)throw new Error(d.error||"Could not update request.");await load();if(action==="accept"){const c=(d.conversation||incomingRequests.find(x=>x.id===id));if(c){setSelected(c);setMessages([]);setMobileChat(true);}}}
  catch(e){setError(e instanceof Error?e.message:"Could not update request.");}
 }
 async function createGroup(e?:React.FormEvent){
  e?.preventDefault();
  if(groupCreating)return;
  const participantNexusIds=groupMemberIds.split(",").map(x=>x.trim()).filter(Boolean);
  if(!groupTitle.trim()||participantNexusIds.length===0){setError("Weka jina la group na angalau NEXUS ID moja.");return;}
  setGroupCreating(true);setError("");
  try{
   const r=await fetch("/api/messenger/groups",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({title:groupTitle.trim(),participantNexusIds})});
   const d=await readJsonResponse(r);
   if(!r.ok)throw new Error(d.error||"Group haikuundwa.");
   const c=d.conversation as Conversation;
   setActiveTab("chats");setSelected(c);setMessages([]);setMobileChat(true);setQuery("");
   setGroupDialogOpen(false);setGroupTitle("");setGroupMemberIds("");
   void load();
  }catch(e){setError(e instanceof Error?e.message:"Group haikuundwa.");}
  finally{setGroupCreating(false);}
 }
 async function manageGroup(){
  if(!selected?.isGroup)return;
  setGroupEditTitle(selected.title||"");
  setGroupAddIds("");
  setGroupInfoOpen(true);
 }
 async function updateGroup(action:"rename"|"add"|"remove"|"leave",extra?:{participantId?:string}){
  if(!selected?.isGroup||groupActionBusy)return;
  if(action==="rename"&&!groupEditTitle.trim())return;
  if(action==="add"&&!groupAddIds.trim())return;
  if(action==="leave"&&!window.confirm("Una uhakika unataka kuondoka kwenye group hili?"))return;
  if(action==="remove"&&!extra?.participantId)return;
  setGroupActionBusy(true);setError("");
  try{
   const method=action==="remove"||action==="leave"?"DELETE":"PATCH";
   const payload=action==="rename"?{action,title:groupEditTitle.trim()}:action==="add"?{action,participantNexusIds:groupAddIds.split(",").map(v=>v.trim()).filter(Boolean)}:action==="remove"?{action,participantId:extra!.participantId}:{action};
   const r=await fetch("/api/messenger/groups/"+selected.id,{method,headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});
   const d=await readJsonResponse(r);
   if(!r.ok)throw new Error(d.error||"Group haikuweza kubadilishwa.");
   if(action==="leave"){setSelected(null);setMessages([]);setMobileChat(false);setGroupInfoOpen(false);}
   if(action==="rename")setSelected(v=>v?{...v,title:d.title}:v);
   if(action==="add")setGroupAddIds("");
   await load();
   if(action==="add")setGroupInfoOpen(true);
  }catch(e){setError(e instanceof Error?e.message:"Group haikuweza kubadilishwa.");}
  finally{setGroupActionBusy(false);}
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
 async function toggleStar(messageId:string){
  if(!selected)return;
  try{
   const r=await fetch("/api/messenger/"+selected.id+"/star",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({messageId})});
   const d=await readJsonResponse(r);if(!r.ok)throw new Error(d.error||"Star haijahifadhiwa.");
   setStarredMessageIds(ids=>d.starred?[...ids.filter(id=>id!==messageId),messageId]:ids.filter(id=>id!==messageId));
  }catch(e){setError(e instanceof Error?e.message:"Star haijahifadhiwa.");}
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
  if(action==="edit"){setEditingMessageId(message.id);setEditDraft(message.body);setReplyingTo(null);return;}
  if(!window.confirm("Delete this message for everyone?"))return;
  setEditingMessageId(message.id);setError("");
  try{
   const r=await fetch("/api/messenger/"+selected.id+"/messages",{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({action,messageId:message.id})});
   const d=await readJsonResponse(r);if(!r.ok)throw new Error(d.error||"Could not delete message.");
   setMessages(v=>v.map(item=>item.id===message.id?d.message:item));
  }catch(e){setError(e instanceof Error?e.message:"Could not delete message.");}
  finally{setEditingMessageId(null);}
 }
 async function saveEditedMessage(e:React.FormEvent){
  e.preventDefault();
  if(!selected||!editingMessageId||!editDraft.trim())return;
  const messageId=editingMessageId;setError("");
  try{
   const r=await fetch("/api/messenger/"+selected.id+"/messages",{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"edit",messageId,body:editDraft.trim()})});
   const d=await readJsonResponse(r);if(!r.ok)throw new Error(d.error||"Could not edit message.");
   setMessages(v=>v.map(item=>item.id===messageId?d.message:item));setEditingMessageId(null);setEditDraft("");
  }catch(e){setError(e instanceof Error?e.message:"Could not edit message.");}
 }
 async function copyMessage(message:Message){
  if(message.isDeleted)return;
  try{await navigator.clipboard.writeText(message.body);setCopiedMessageId(message.id);window.setTimeout(()=>setCopiedMessageId(current=>current===message.id?null:current),1800);}
  catch{setError("Copy haikufanikiwa. Ruhusu clipboard kwenye browser kisha jaribu tena.");}
 }
 async function forwardMessage(){
  if(!selected||!forwardingMessage||!forwardingTo||forwardingBusy)return;
  setForwardingBusy(true);setError("");
  try{
   const target=conversations.find(item=>item.id===forwardingTo);
   if(!target)throw new Error("Chagua mazungumzo yaliyopo.");
   const body="↪ Forwarded\n"+forwardingMessage.body;
   const r=await fetch("/api/messenger/"+target.id+"/messages",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({body})});
   const d=await readJsonResponse(r);if(!r.ok)throw new Error(d.error||"Ujumbe hauku-forward.");
   setForwardingMessage(null);setForwardingTo("");
   setSelected(target);setMobileChat(true);setActiveTab("chats");
  }catch(e){setError(e instanceof Error?e.message:"Ujumbe hauku-forward.");}
  finally{setForwardingBusy(false);}
 }
 function chooseAttachment(file:File|null){
  if(attachmentPreview)URL.revokeObjectURL(attachmentPreview);
  setAttachment(null);setAttachmentPreview("");
  if(!file)return;
  const type=file.type||"";
  const mediaType=type.startsWith("image/")?"image":type.startsWith("video/")?"video":type.startsWith("audio/")?"audio":"raw";
  const limit=mediaType==="video"?100:mediaType==="image"?15:25;
  if(mediaType==="raw"&&file.size>limit*1024*1024){setError("Documents must be 25 MB or smaller.");return;}
  if(mediaType==="image"&&file.size>limit*1024*1024){setError("Images must be 15 MB or smaller.");return;}
  if(mediaType==="video"&&file.size>limit*1024*1024){setError("Videos must be 100 MB or smaller.");return;}
  if(mediaType==="audio"&&file.size>limit*1024*1024){setError("Audio must be 25 MB or smaller.");return;}
  if(attachmentPreview)URL.revokeObjectURL(attachmentPreview);
  setAttachment(file);setAttachmentPreview(mediaType==="image"?URL.createObjectURL(file):"");setError("");
 }
 async function startVoiceRecording(){
  if(recording||sending||!selected)return;
  if(!navigator.mediaDevices?.getUserMedia||typeof MediaRecorder==="undefined"){setError("Voice recording is not supported by this browser. Try choosing an audio file instead.");return;}
  try{
   const stream=await navigator.mediaDevices.getUserMedia({audio:true});
   recorderStreamRef.current=stream;recorderChunksRef.current=[];discardRecordingRef.current=false;
   const candidates=["audio/webm;codecs=opus","audio/webm","audio/mp4","audio/ogg;codecs=opus"];
   const mimeType=candidates.find(type=>MediaRecorder.isTypeSupported(type));
   const recorder=mimeType?new MediaRecorder(stream,{mimeType}):new MediaRecorder(stream);
   recorderRef.current=recorder;
   recorder.ondataavailable=event=>{if(event.data.size>0)recorderChunksRef.current.push(event.data);};
   recorder.onerror=()=>{discardRecordingRef.current=true;setError("Recording failed. Check microphone permission and try again.");if(recorder.state!=="inactive"){try{recorder.stop();}catch{recorderStreamRef.current?.getTracks().forEach(track=>track.stop());recorderStreamRef.current=null;recorderRef.current=null;recorderChunksRef.current=[];setRecording(false);setRecordingSeconds(0);if(recordingTimerRef.current!==null){window.clearInterval(recordingTimerRef.current);recordingTimerRef.current=null;}}}else{recorderStreamRef.current?.getTracks().forEach(track=>track.stop());recorderStreamRef.current=null;recorderRef.current=null;recorderChunksRef.current=[];setRecording(false);setRecordingSeconds(0);if(recordingTimerRef.current!==null){window.clearInterval(recordingTimerRef.current);recordingTimerRef.current=null;}}};
   recorder.onstop=()=>{
    const chunks=recorderChunksRef.current;
    const type=recorder.mimeType||chunks[0]?.type||"audio/webm";
    const blob=new Blob(chunks,{type});
    if(!discardRecordingRef.current&&blob.size>0){
     const extension=type.includes("mp4")?"m4a":type.includes("ogg")?"ogg":"webm";
     const file=new File([blob],"NEXUS-voice-note-"+Date.now()+"."+extension,{type});
     if(file.size>25*1024*1024)setError("Voice note is too large. Maximum size is 25 MB.");
     else chooseAttachment(file);
    }
    recorderStreamRef.current?.getTracks().forEach(track=>track.stop());
    recorderStreamRef.current=null;recorderRef.current=null;recorderChunksRef.current=[];
    setRecording(false);setRecordingSeconds(0);
    if(recordingTimerRef.current!==null){window.clearInterval(recordingTimerRef.current);recordingTimerRef.current=null;}
   };
   recorder.start(250);setRecording(true);setRecordingSeconds(0);
   recordingTimerRef.current=window.setInterval(()=>setRecordingSeconds(value=>value+1),1000);
  }catch(error){
   recorderStreamRef.current?.getTracks().forEach(track=>track.stop());recorderStreamRef.current=null;
   setError(error instanceof Error&&error.name==="NotAllowedError"?"Microphone permission was denied. Allow microphone access in your browser settings.":"Could not start microphone recording. Try again.");
  }
 }
 function stopVoiceRecording(discard=false){
  const recorder=recorderRef.current;
  if(!recorder||recorder.state==="inactive")return;
  discardRecordingRef.current=discard;
  recorder.stop();
 }
 async function sendMessage(e:React.FormEvent){
  e.preventDefault();if(!selected||(!draft.trim()&&!attachment)||sending||attachmentBusy)return;setSending(true);setError("");
  try{
   let mediaUrl:string|null=null,mediaType:string|null=null;
   if(attachment){
    setAttachmentBusy(true);
    mediaType=attachment.type.startsWith("image/")?"image":attachment.type.startsWith("video/")?"video":attachment.type.startsWith("audio/")?"audio":"raw";
    const sr=await fetch("/api/social/media-signature",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({resourceType:mediaType==="audio"?"video":mediaType,folder:"messenger-files"})});
    const sig=await readJsonResponse(sr);if(!sr.ok)throw new Error(sig.error||"Media upload is not configured.");
    const form=new FormData();form.append("file",attachment);form.append("api_key",sig.apiKey);form.append("timestamp",String(sig.timestamp));form.append("folder",sig.folder);form.append("signature",sig.signature);
    const uploadedResponse=await fetch("https://api.cloudinary.com/v1_1/"+sig.cloudName+"/"+sig.resourceType+"/upload",{method:"POST",body:form});
    const uploaded=await readJsonResponse(uploadedResponse);if(!uploadedResponse.ok)throw new Error(uploaded.error?.message||"File upload failed.");
    mediaUrl=uploaded.secure_url;
   }
   const body=draft.trim()||(attachment?"": "");
   const r=await fetch("/api/messenger/"+selected.id+"/messages",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({body:body||" ",replyToId:replyingTo?.id||null,mediaUrl,mediaType,mediaName:attachment?.name||null,mediaSize:attachment?.size||null})});
   const d=await readJsonResponse(r);if(!r.ok)throw new Error(d.error||"Message not sent.");
   setMessages(v=>[...v,d.message]);setDraft("");setReplyingTo(null);if(attachmentPreview)URL.revokeObjectURL(attachmentPreview);setAttachment(null);setAttachmentPreview("");if(attachmentInput.current)attachmentInput.current.value="";void load();
  }catch(e){setError(e instanceof Error?e.message:"Message not sent.");}finally{setSending(false);setAttachmentBusy(false);}
 }
 return <section className="campus-messenger">
  <header className="messenger-facebook-heading"><div className="messenger-brand"><h2>NEXUS</h2><span>Messenger</span></div><div className="messenger-top-actions"><button type="button" aria-label="Search chats" onClick={()=>document.querySelector<HTMLInputElement>(".messenger-search input")?.focus()}><Search size={21}/></button><button type="button" aria-label="Create group" title="Create a group chat" onClick={()=>{setError("");setGroupDialogOpen(true);}}><UsersRound size={22}/></button></div></header>
  {error&&<p className="messenger-error">{error}</p>}
  {groupDialogOpen&&<div className="messenger-modal-backdrop" role="presentation" onMouseDown={e=>{if(e.target===e.currentTarget)setGroupDialogOpen(false);}}>
   <form className="messenger-group-dialog" onSubmit={createGroup} role="dialog" aria-modal="true" aria-labelledby="messenger-group-title">
    <div className="messenger-group-dialog-head"><span className="messenger-group-dialog-icon"><UsersRound size={22}/></span><div><h3 id="messenger-group-title">New group</h3><p>Create a campus group chat</p></div><button type="button" aria-label="Close" onClick={()=>setGroupDialogOpen(false)}>×</button></div>
    <label>Group name<input autoFocus value={groupTitle} onChange={e=>setGroupTitle(e.target.value)} placeholder="e.g. Software Engineering Class" maxLength={100} required/></label>
    <label>Members' NEXUS IDs<textarea value={groupMemberIds} onChange={e=>setGroupMemberIds(e.target.value)} placeholder="NX-12345678, NX-87654321" rows={3} required/></label>
    <small>Separate multiple NEXUS IDs with commas. You can add more members later.</small>
    <div className="messenger-group-dialog-actions"><button type="button" onClick={()=>setGroupDialogOpen(false)}>Cancel</button><button type="submit" disabled={groupCreating||!groupTitle.trim()||!groupMemberIds.trim()}>{groupCreating?"Creating…":"Create group"}</button></div>
   </form>
  </div>}
  {forwardingMessage&&<div className="messenger-modal-backdrop" role="presentation" onMouseDown={e=>{if(e.target===e.currentTarget&&!forwardingBusy)setForwardingMessage(null);}}>
   <section className="messenger-forward-dialog" role="dialog" aria-modal="true" aria-labelledby="messenger-forward-title">
    <header><div><small>SHARE MESSAGE</small><h3 id="messenger-forward-title">Forward message</h3></div><button type="button" aria-label="Close" onClick={()=>setForwardingMessage(null)}>×</button></header>
    <div className="messenger-forward-preview"><span>↪ Forwarded</span><p>{forwardingMessage.body}</p></div>
    <label htmlFor="messenger-forward-target">Choose a chat</label>
    <div className="messenger-forward-list">{conversations.filter(item=>item.id!==selected?.id).map(item=><button type="button" key={item.id} className={forwardingTo===item.id?"selected":""} onClick={()=>setForwardingTo(item.id)}><span>{(item.title||item.otherUsers.map(person=>person.name).join(", ")).slice(0,1).toUpperCase()}</span><b>{item.title||item.otherUsers.map(person=>person.name).join(", ")||"Campus chat"}</b><i>{forwardingTo===item.id?"Selected":""}</i></button>)}{conversations.filter(item=>item.id!==selected?.id).length===0&&<p className="messenger-forward-empty">No other chats available yet.</p>}</div>
    <footer><button type="button" onClick={()=>setForwardingMessage(null)}>Cancel</button><button type="button" disabled={!forwardingTo||forwardingBusy} onClick={()=>void forwardMessage()}>{forwardingBusy?"Forwarding…":"Forward"}</button></footer>
   </section>
  </div>}
  {groupInfoOpen&&selected?.isGroup&&<div className="messenger-modal-backdrop" role="presentation" onMouseDown={e=>{if(e.target===e.currentTarget&&!groupActionBusy)setGroupInfoOpen(false);}}>
   <section className="messenger-group-info" role="dialog" aria-modal="true" aria-labelledby="messenger-group-info-title">
    <header className="messenger-group-info-head"><button type="button" aria-label="Close group info" onClick={()=>setGroupInfoOpen(false)}>×</button><div><small>GROUP DETAILS</small><h3 id="messenger-group-info-title">Group info</h3></div><span><UsersRound size={20}/></span></header>
    <div className="messenger-group-cover"><span><UsersRound size={34}/></span><h2>{selected.title||"Campus group"}</h2><p>{selected.otherUsers.length+1} participants · NEXUS Messenger</p></div>
    <div className="messenger-group-info-section"><label htmlFor="messenger-group-rename">Group name</label><div className="messenger-group-inline-form"><input id="messenger-group-rename" value={groupEditTitle} onChange={e=>setGroupEditTitle(e.target.value)} maxLength={100}/><button type="button" disabled={groupActionBusy||!groupEditTitle.trim()||groupEditTitle.trim()===(selected.title||"")} onClick={()=>void updateGroup("rename")}>Save</button></div></div>
    <div className="messenger-group-info-section"><div className="messenger-group-members-heading"><b>Participants</b><small>{selected.otherUsers.length+1}/50</small></div><div className="messenger-group-member"><span className="messenger-group-member-avatar">{currentUser.name.slice(0,1).toUpperCase()}</span><span><b>You</b><small>Group participant</small></span><em>YOU</em></div>
     {selected.otherUsers.map(person=><div className="messenger-group-member" key={person.id}><span className="messenger-group-member-avatar">{person.avatarUrl?<img src={person.avatarUrl} alt=""/>:person.name.slice(0,1).toUpperCase()}</span><span><b>{person.name}</b><small>{person.nexusId||"NEXUS member"}</small></span><button type="button" disabled={groupActionBusy} onClick={()=>{if(window.confirm("Ondoa "+person.name+" kwenye group?"))void updateGroup("remove",{participantId:person.id});}} aria-label={"Remove "+person.name}>Remove</button></div>)}
    </div>
    <div className="messenger-group-info-section"><label htmlFor="messenger-group-add">Add participants</label><div className="messenger-group-inline-form"><input id="messenger-group-add" value={groupAddIds} onChange={e=>setGroupAddIds(e.target.value)} placeholder="Enter NEXUS IDs separated by commas"/><button type="button" disabled={groupActionBusy||!groupAddIds.trim()} onClick={()=>void updateGroup("add")}>Add</button></div><small className="messenger-group-hint">You can add multiple active NEXUS members. Maximum 50 participants.</small></div>
    <footer className="messenger-group-info-footer"><button type="button" disabled={groupActionBusy} onClick={()=>void updateGroup("leave")}>Leave group</button><button type="button" onClick={()=>setGroupInfoOpen(false)}>Done</button></footer>
   </section>
  </div>}
  <div className={"messenger-layout"+(selected?"":" messenger-no-selection")+(mobileChat?" mobile-chat-open":"")}>
   <aside className={mobileChat?"messenger-sidebar hide-mobile":"messenger-sidebar"}>
    <div className="messenger-tabs" role="tablist" aria-label="Messenger sections"><button type="button" role="tab" aria-selected={activeTab==="chats"} className={activeTab==="chats"?"active":""} onClick={()=>setActiveTab("chats")}>CHATS</button><button type="button" role="tab" aria-selected={activeTab==="updates"} className={activeTab==="updates"?"active":""} onClick={()=>setActiveTab("updates")}>UPDATES</button><button type="button" role="tab" aria-selected={activeTab==="communities"} className={activeTab==="communities"?"active":""} onClick={()=>setActiveTab("communities")}>COMMUNITIES</button><button type="button" role="tab" aria-selected={activeTab==="calls"} className={activeTab==="calls"?"active":""} onClick={()=>setActiveTab("calls")}>CALLS</button><button type="button" role="tab" aria-selected={activeTab==="contacts"} className={activeTab==="contacts"?"active":""} onClick={()=>setActiveTab("contacts")}>CONTACTS</button></div><div className="messenger-search"><Search size={17}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search chats or students"/></div>
    {query.trim().length>=2&&users.length>0&&<div className="messenger-search-results"><small>STUDENTS · START CHAT</small>{users.map(p=>{const sent=outgoingRequests.some(x=>x.otherUsers.some(y=>y.id===p.id));return <button key={p.id} onClick={()=>!sent&&void startChat(p)} disabled={sent}><span className="messenger-avatar">{p.avatarUrl?<img src={p.avatarUrl} alt=""/>:p.name.slice(0,1)}<i className={p.online?"is-online":""}/></span><span><b>{p.name}</b><small>{p.nexusId||"NEXUS member"} · {p.online?"Active now":([p.course,p.university].filter(Boolean).join(" · ")||presenceLabel(p))}</small></span>{sent?<small>Request sent</small>:<Plus size={16}/>}</button>})}</div>}
    {incomingRequests.length>0&&<div className="messenger-search-results"><small>MESSAGE REQUESTS · {incomingRequests.length}</small>{incomingRequests.map(c=>{const p=c.otherUsers[0];return <div className="messenger-request-card" key={c.id}><b>{p?.name||"Student"}</b><small>Wants to start a private chat</small><div><button onClick={()=>void respondToRequest(c.id,"accept")}>Accept</button><button onClick={()=>void respondToRequest(c.id,"decline")}>Decline</button></div></div>})}</div>}
    {activeTab==="chats"&&<>{outgoingRequests.length>0&&!showArchived&&<div className="messenger-list-heading"><b>Requests sent</b><small>{outgoingRequests.length}</small></div>}
    <div className="messenger-list-heading"><b>{showArchived?"Archived chats":"All chats"}</b><button type="button" className="messenger-archive-switch" onClick={()=>setShowArchived(v=>!v)}>{showArchived?"← Back to chats":`Archived · ${archivedConversations.length}`}</button></div>
    {loading?<p className="messenger-empty">Loading conversations…</p>:displayedConversations.length===0?<p className="messenger-empty">{showArchived?"No archived chats.":"No chats yet. Tap + to find a student and start a conversation."}</p>:displayedConversations.map(c=>{const name=c.title||c.otherUsers.map(x=>x.name).join(", ")||"Campus chat";return <div key={c.id} role="group" className={"messenger-conversation "+(selected?.id===c.id?"active":"")}><button type="button" className="messenger-conversation-open" onClick={()=>{setSelected(c);setConversations(items=>items.map(item=>item.id===c.id?{...item,unreadCount:0}:item));setArchivedConversations(items=>items.map(item=>item.id===c.id?{...item,unreadCount:0}:item));setMobileChat(true)}}><span className="messenger-avatar">{c.otherUsers[0]?.avatarUrl?<img src={c.otherUsers[0].avatarUrl} alt=""/>:name.slice(0,1)}<i className={c.otherUsers.some(x=>x.online)?"is-online":""}/></span><span className="messenger-conversation-copy"><b>{name}{c.pinnedAt&&<span className="messenger-pinned-mark" title="Pinned chat"> 📌</span>}{c.notificationsMuted&&<span title="Notifications muted"> 🔕</span>}</b><small className={c.unreadCount?"messenger-unread-preview":""}>{c.otherUsers[0]?.online&&!c.lastMessage?<em className="messenger-list-online">● Active now</em>:(c.lastMessage?.body||presenceLabel(c.otherUsers[0]))}</small>{!!c.unreadCount&&<span className="messenger-unread-badge" aria-label={`${c.unreadCount} unread messages`}>{c.unreadCount>99?"99+":c.unreadCount}</span>}</span><small className="messenger-time">{c.lastMessage?new Date(c.lastMessage.createdAt).toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"}):""}</small></button><button type="button" className={"messenger-pin-toggle "+(c.pinnedAt?"is-pinned":"")} title={c.pinnedAt?"Unpin chat":"Pin chat"} aria-label={c.pinnedAt?"Unpin chat":"Pin chat"} onClick={()=>void togglePinnedChat(c)}>📌</button><button type="button" className="messenger-chat-action" title={showArchived?"Unarchive chat":"Archive chat"} aria-label={showArchived?"Unarchive chat":"Archive chat"} onClick={()=>void updateChatPreference(c,showArchived?"unarchive":"archive")}>{showArchived?"↩":"▱"}</button><button type="button" className={"messenger-chat-action "+(c.notificationsMuted?"is-muted":"")} title={c.notificationsMuted?"Unmute notifications":"Mute notifications"} aria-label={c.notificationsMuted?"Unmute notifications":"Mute notifications"} onClick={()=>void updateChatPreference(c,c.notificationsMuted?"unmute":"mute")}>{c.notificationsMuted?"🔕":"🔔"}</button></div>})}</>}{activeTab!=="chats"&&(activeTab==="contacts"?<section className="messenger-contacts-panel"><div className="messenger-contacts-title"><div><small>YOUR ADDRESS BOOK</small><h3>Contacts</h3></div><span>{contacts.length}</span></div><form className="messenger-contact-form" onSubmit={saveContact}><input value={contactName} onChange={e=>setContactName(e.target.value)} placeholder="Jina la mtu" maxLength={100} required/><input value={contactPhone} onChange={e=>setContactPhone(e.target.value)} placeholder="Namba ya simu · 0712345678" inputMode="tel" maxLength={24} required/><button type="submit" disabled={contactBusy||!contactName.trim()||!contactPhone.trim()}>{contactBusy?"Inahifadhi…":<><UserPlus size={17}/> Hifadhi namba</>}</button></form>{contactError&&<p className="messenger-error">{contactError}</p>}<div className="messenger-contact-search"><Search size={16}/><input value={contactSearch} onChange={e=>setContactSearch(e.target.value)} placeholder="Tafuta contact"/></div><div className="messenger-contact-list">{contacts.filter(c=>(c.name+" "+c.phone).toLowerCase().includes(contactSearch.toLowerCase())).map(c=><div className="messenger-contact-row" key={c.id}><span className="messenger-contact-avatar">{c.name.slice(0,1).toUpperCase()}</span><span className="messenger-contact-copy"><b>{c.name}</b><small>{c.phone}</small></span><a href={"tel:"+c.phone} aria-label={"Piga "+c.name}><Phone size={17}/></a><button type="button" onClick={()=>void deleteContact(c.id)} aria-label={"Futa "+c.name}><Trash2 size={16}/></button></div>)}{contacts.length===0&&<div className="messenger-tab-empty"><ContactIcon size={28}/><b>Hakuna contacts bado</b><p>Hifadhi jina na namba ya simu ili uzipate hapa wakati wowote.</p></div>}</div></section>:activeTab==="updates"?<CampusStories user={{id:currentUser.id,name:currentUser.name}}/>:<MessengerExtras tab={activeTab as "communities"|"calls"} currentUserId={currentUser.id}/>)}<button type="button" className="messenger-fab" aria-label="Start a new chat" title="New chat" onClick={()=>{setActiveTab("chats");document.querySelector<HTMLInputElement>(".messenger-search input")?.focus()}}><MessageSquareText size={23}/></button><nav className="messenger-bottom-nav" aria-label="Messenger navigation"><button type="button" className={activeTab==="chats"?"active":""} onClick={()=>setActiveTab("chats")}><MessageCircle size={21}/><span>Chats</span></button><button type="button" className={activeTab==="updates"?"active":""} onClick={()=>setActiveTab("updates")}><CircleDashed size={21}/><span>Updates</span></button><button type="button" className={activeTab==="communities"?"active":""} onClick={()=>setActiveTab("communities")}><UsersRound size={21}/><span>Communities</span></button><button type="button" className={activeTab==="calls"?"active":""} onClick={()=>setActiveTab("calls")}><PhoneCall size={21}/><span>Calls</span></button><button type="button" className={activeTab==="contacts"?"active":""} onClick={()=>setActiveTab("contacts")}><ContactIcon size={21}/><span>Contacts</span></button></nav>
   </aside>
   <div className={mobileChat?"messenger-chat":"messenger-chat empty-chat"}>
    {selected?<><header className="messenger-chat-head"><button className="messenger-back" onClick={()=>setMobileChat(false)}><ArrowLeft size={18}/></button><span className="messenger-avatar">{selected.otherUsers[0]?.avatarUrl?<img src={selected.otherUsers[0].avatarUrl} alt=""/>:activeName.slice(0,1)}<i className={selected.otherUsers.some(x=>x.online)?"is-online":""}/></span><div className="messenger-head-copy"><b>{activeName}</b><small><i className={selected.otherUsers.some(x=>x.online)?"messenger-status-dot online":"messenger-status-dot"}/>{selected.isGroup?"Group conversation":presenceLabel(selected.otherUsers[0])}</small></div>{!selected.isGroup&&<><button type="button" className="messenger-video-call messenger-audio-call" onClick={()=>void startCall("voice")} aria-label="Start voice call" title="Voice call"><Phone size={18}/></button><button type="button" className="messenger-video-call" onClick={()=>void startCall("video")} aria-label="Start video call" title="Video call"><Video size={19}/></button></>}{selected.isGroup&&<button type="button" className="messenger-video-call" onClick={()=>void manageGroup()} aria-label="Group info" title="Group info"><MoreVertical size={20}/></button>}<label className="messenger-ttl-control" title="Disappearing messages"><span>⏳</span><select aria-label="Disappearing messages timer" value={messageTtlSeconds} onChange={e=>void updateDisappearingMessages(Number(e.target.value))}><option value={0}>Off</option><option value={86400}>24 hours</option><option value={604800}>7 days</option><option value={7776000}>90 days</option></select></label><button type="button" className="messenger-video-call" onClick={()=>{setMessageSearchOpen(v=>!v);setMessageSearch("");}} aria-label="Search messages" title="Search messages"><Search size={18}/></button></header>
      {messageSearchOpen&&<div className="messenger-message-search"><Search size={17}/><input autoFocus value={messageSearch} onChange={e=>setMessageSearch(e.target.value)} placeholder="Search in this conversation…"/><button type="button" onClick={()=>{setMessageSearch("");setMessageSearchOpen(false);}} aria-label="Close message search">×</button><small>{visibleMessages.length}/{messages.length}</small></div>}
      <div className="messenger-messages" ref={messagesViewport} onScroll={e=>{const el=e.currentTarget;shouldStickToBottom.current=el.scrollHeight-el.scrollTop-el.clientHeight<120;}}>{messages.length===0?<div className="messenger-empty-chat"><MessageCircle size={28}/><b>Start a conversation</b><span>Say hello and make a new campus connection.</span></div>:visibleMessages.length===0?<div className="messenger-empty-chat"><Search size={26}/><b>No messages found</b><span>Try another word or phrase.</span></div>:visibleMessages.map(m=><div key={m.id} className={"messenger-bubble-row "+(m.sender.id===currentUser.id?"mine":"theirs")}><article className="messenger-bubble">{m.replyTo&&<div className="messenger-reply-quote"><b>{m.replyTo.sender.name}</b><span>{m.replyTo.body}</span></div>}{m.mediaUrl&&!m.isDeleted&&m.mediaType==="image"&&<a className="messenger-media-image" href={m.mediaUrl} target="_blank" rel="noreferrer"><img src={m.mediaUrl} alt={m.mediaName||"Shared image"} loading="lazy"/></a>}{m.mediaUrl&&!m.isDeleted&&m.mediaType==="video"&&<video className="messenger-media-video" src={m.mediaUrl} controls preload="metadata"/>}{m.mediaUrl&&!m.isDeleted&&m.mediaType==="audio"&&<audio className="messenger-media-audio" src={m.mediaUrl} controls preload="metadata"/>}{m.mediaUrl&&!m.isDeleted&&m.mediaType==="raw"&&<a className="messenger-file-card" href={m.mediaUrl} target="_blank" rel="noreferrer" download={m.mediaName||undefined}><FileText size={22}/><span><b>{m.mediaName||"Shared document"}</b><small>{m.mediaSize?Math.max(1,Math.round(m.mediaSize/1024))+" KB":"Document"}</small></span></a>}<p>{m.isDeleted?"This message was deleted":m.body.startsWith("📹 Video call invitation: https://meet.jit.si/")?<><span>📹 Video call invitation </span><a href={m.body.slice("📹 Video call invitation: ".length)} target="_blank" rel="noreferrer">Join video call</a></>:m.body.startsWith("📞 Voice call invitation: https://meet.jit.si/")?<><span>📞 Voice call invitation </span><a href={m.body.slice("📞 Voice call invitation: ".length)} target="_blank" rel="noreferrer">Join voice call</a></>:m.body}</p><small>{starredMessageIds.includes(m.id)&&<Star size={11} fill="currentColor" aria-label="Starred message"/>} {new Date(m.createdAt).toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"})} {m.editedAt&&!m.isDeleted&&<span> · edited</span>} {m.sender.id===currentUser.id&&<><CheckCheck size={12}/><span className="messenger-receipt-label">{peerReadAt&&new Date(peerReadAt).getTime()>=new Date(m.createdAt).getTime()?"Seen":m.deliveredAt?"Delivered":"Sent"}</span></>}</small><div className="messenger-message-actions"><button type="button" onClick={()=>void toggleStar(m.id)} disabled={!!m.isDeleted} className={starredMessageIds.includes(m.id)?"messenger-starred-action":""} aria-label={starredMessageIds.includes(m.id)?"Remove star":"Star message"}><Star size={12} fill={starredMessageIds.includes(m.id)?"currentColor":"none"}/>{starredMessageIds.includes(m.id)?"Starred":"Star"}</button><button type="button" onClick={()=>setReplyingTo(m)} disabled={!!m.isDeleted}>Reply</button><button type="button" onClick={()=>void copyMessage(m)} disabled={!!m.isDeleted}>{copiedMessageId===m.id?<><Check size={12}/> Copied</>:<><Copy size={12}/> Copy</>}</button><button type="button" onClick={()=>{setForwardingMessage(m);setForwardingTo("");}} disabled={!!m.isDeleted}>Forward</button>{m.sender.id===currentUser.id&&!m.isDeleted&&<><button type="button" disabled={editingMessageId===m.id} onClick={()=>void updateMessage(m,"edit")}>Edit</button><button type="button" disabled={editingMessageId===m.id} onClick={()=>void updateMessage(m,"delete")}>Delete</button></>}</div>{!m.isDeleted&&<div className="messenger-reactions">{reactionOptions.map(emoji=>{const matches=(m.reactions||[]).filter(item=>item.emoji===emoji);const mine=matches.some(item=>item.userId===currentUser.id);return <button type="button" key={emoji} disabled={!!m.isDeleted} className={mine?"messenger-reaction is-reacted":"messenger-reaction"} onClick={()=>void toggleReaction(m.id,emoji)} aria-label={"React with "+emoji}>{emoji}{matches.length>0&&<span>{matches.length}</span>}</button>})}</div>}</article></div>)}</div>
      <form className="messenger-compose" onSubmit={editingMessageId?saveEditedMessage:sendMessage}>{!editingMessageId&&<><input ref={attachmentInput} type="file" hidden accept="image/*,video/*,audio/*,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.zip" onChange={e=>chooseAttachment(e.target.files?.[0]||null)}/>{attachment&&<div className="messenger-attachment-preview">{attachmentPreview?<img src={attachmentPreview} alt="Attachment preview"/>:<FileText size={20}/>}<span><b>{attachment.name}</b><small>{Math.max(1,Math.round(attachment.size/1024))} KB</small></span><button type="button" onClick={()=>{chooseAttachment(null);if(attachmentInput.current)attachmentInput.current.value="";}} aria-label="Remove attachment"><X size={16}/></button></div>}<button type="button" className="messenger-attach-button" disabled={sending||recording} aria-label="Attach image, video, audio or document" onClick={()=>attachmentInput.current?.click()}><Paperclip size={19}/></button>{!attachment&&!recording&&<button type="button" className="messenger-attach-button messenger-mic-button" disabled={sending} aria-label="Record voice note" onClick={()=>void startVoiceRecording()}><Mic size={19}/></button>}{recording&&<div className="messenger-recording-controls"><span className="messenger-recording-dot"/><b>Recording {Math.floor(recordingSeconds/60)}:{String(recordingSeconds%60).padStart(2,"0")}</b><button type="button" onClick={()=>stopVoiceRecording(true)} aria-label="Cancel recording"><X size={17}/></button><button type="button" className="messenger-recording-stop" onClick={()=>stopVoiceRecording(false)} aria-label="Stop and attach voice note"><Square size={15} fill="currentColor"/></button></div>}</>}{editingMessageId?<div className="messenger-reply-composer messenger-edit-composer"><span><b>Editing message</b><small>Changes will be visible in this chat</small></span><button type="button" onClick={()=>{setEditingMessageId(null);setEditDraft("");}} aria-label="Cancel editing">×</button></div>:replyingTo&&<div className="messenger-reply-composer"><span><b>Replying to {replyingTo.sender.name}</b><small>{replyingTo.body}</small></span><button type="button" onClick={()=>setReplyingTo(null)} aria-label="Cancel reply">×</button></div>}{editingMessageId?<textarea autoFocus value={editDraft} onChange={e=>setEditDraft(e.target.value)} placeholder="Edit message…" maxLength={4000} rows={1}/>:<textarea value={draft} onChange={e=>setDraft(e.target.value)} placeholder="Write a message…" maxLength={4000} rows={1}/>}<button disabled={editingMessageId?!editDraft.trim():(!draft.trim()&&!attachment)||sending||recording} aria-label={editingMessageId?"Save edited message":"Send message"}>{editingMessageId?<Check size={18}/>:<Send size={18}/>}</button></form>
    </>:<div className="messenger-empty-chat"><MessageCircle size={36}/><b>Your campus conversations, in one place</b><span>Choose a conversation or search for a student to start chatting.</span><div className="messenger-encryption-note"><Users size={15}/> Search for a student and start a private conversation instantly.</div></div>}
   </div>
  </div>
 </section>;
}
