"use client";

import { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import PushNotifications from "@/components/push-notifications";
import PwaInstall from "@/components/pwa-install";
import NotificationInbox from "@/components/notification-inbox";
import EngagementTracker from "@/components/engagement-tracker";
import DataUsageTracker from "@/components/data-usage-tracker";
import CampusMessenger from "@/components/campus-messenger";
import CampusGlobalSearch from "@/components/campus-global-search";
import CampusInsightsDashboard from "@/components/campus-insights-dashboard";
import { Activity, Bell, Bot, BookOpen, CalendarDays, ChevronRight, CircleHelp, GraduationCap, LayoutDashboard, LogOut, Plus, Shield, Wallet, X, ArrowUpRight, Clock3, Sparkles, Megaphone, Video, Users, ChartNoAxesCombined, Settings, Globe2, MessageCircle, Menu, Download, ShieldAlert, MessageSquareText, Trophy, Sun, Moon } from "lucide-react";

type User = { id: string; name: string; email: string; role: string; avatarUrl?: string | null };
type Expense = { id: string; title: string; category: string; amount: number; createdAt: string };
type Notice = { id: string; title: string; body: string; createdAt: string };
type ClassEvent = { id:string; title:string; courseCode:string|null; location:string|null; startsAt:string; endsAt:string; reminderMins:number };


const BusinessCenter = dynamic(() => import("@/components/business-center"), { loading: () => null });
const EngagementAnalytics = dynamic(() => import("@/components/engagement-analytics"), { loading: () => null });
const CampusVideoHub = dynamic(() => import("@/components/campus-video-hub"), { loading: () => null });
const CampusDiscoveryHub = dynamic(() => import("@/components/campus-discovery-hub"), { loading: () => <div className="section-loading" role="status">Inafungua Discover…</div> });
const SocialFeed = dynamic(() => import("@/components/social-feed"), { loading: () => null });
const NexusMediaHub = dynamic(() => import("@/components/media-hub"), { loading: () => <div className="section-loading" role="status">Inafungua Media Hub…</div> });
const DigitalId = dynamic(() => import("@/components/digital-id"), { loading: () => null });
const CampusGuide = dynamic(() => import("@/components/campus-guide"), { loading: () => null });
const ClassRepPanel = dynamic(() => import("@/components/class-rep-panel"), { loading: () => null });
const ClassMessages = dynamic(() => import("@/components/class-messages"), { loading: () => null });
const StudentLifeHub = dynamic(() => import("@/components/student-life-hub"), { loading: () => null });
const StudyPlanner = dynamic(() => import("@/components/study-planner"), { loading: () => <div className="section-loading" role="status">Inafungua Study Zone…</div> });
const SamBotControlCenter = dynamic(() => import("@/components/sam-bot-control-center"), { loading: () => <div className="section-loading" role="status">Inafungua SAM BOT Operating Intelligence…</div> });
const NexusAIStudy = dynamic(() => import("@/components/nexus-ai-study"), { loading: () => <div className="section-loading" role="status">Inafungua SAM AI…</div> });
const AlarmSystem = dynamic(() => import("@/components/alarm-system"), { loading: () => null });
const DailyIntelligence = dynamic(() => import("@/components/daily-intelligence"), { loading: () => null });
const StudentFinance = dynamic(() => import("@/components/student-finance"), { loading: () => null });
const CampusEventsHub = dynamic(() => import("@/components/campus-events-hub"), { loading: () => null });
const NexusShield = dynamic(() => import("@/components/nexus-shield"), { loading: () => <div className="section-loading" role="status">Inafungua NEXUS Shield…</div> });
const GlobalCampusNetwork = dynamic(() => import("@/components/global-campus-network"), { loading: () => null });

const money = (n:number) => new Intl.NumberFormat("en-TZ",{style:"currency",currency:"TZS",maximumFractionDigits:0}).format(n);

export default function Dashboard({user}:{user:User}) {
  const router=useRouter();
  const [expenses,setExpenses]=useState<Expense[]>([]);
  const [notices,setNotices]=useState<Notice[]>([]);
  const [classes,setClasses]=useState<ClassEvent[]>([]);
  const [loading,setLoading]=useState(true);
  const [modal,setModal]=useState(false);
  const [title,setTitle]=useState("");
  const [amount,setAmount]=useState("");
  const [category,setCategory]=useState("Food");
  const [error,setError]=useState("");
  const [saving,setSaving]=useState(false);
  const [successMessage,setSuccessMessage]=useState("");
  const [activeSection,setActiveSection]=useState("home");
  const [homePanel,setHomePanel]=useState<"overview"|"learning"|"finance"|"updates">("overview");
  const [moreOpen,setMoreOpen]=useState(false);
  const [logoutConfirm,setLogoutConfirm]=useState(false);
  const [loggingOut,setLoggingOut]=useState(false);
  const [theme,setTheme]=useState<"light"|"dark">("light");

  useEffect(()=>{
    try {
      const saved=localStorage.getItem("nexus-theme");
      if(saved==="dark"||saved==="light")setTheme(saved);
    } catch {}
  },[]);
  function toggleTheme(){
    const next=theme==="dark"?"light":"dark";
    setTheme(next);
    document.documentElement.dataset.theme=next;
    try{localStorage.setItem("nexus-theme",next);}catch{}
  }

  useEffect(()=>{
    const requested=new URLSearchParams(window.location.search).get("section");
    const allowed=["home","study","alarm","finance","updates","life","events","discover","social","media","global","messages","videos","ads","analytics","shield","ai","sam-ai"];
    if(requested&&allowed.includes(requested))setActiveSection(requested);
  },[]);

  async function load(silent=false) {
    if(!silent)setLoading(true);
    try {
      const [e,n,t]=await Promise.all([fetch("/api/expenses",{cache:"no-store"}),fetch("/api/announcements",{cache:"no-store"}),fetch("/api/timetable",{cache:"no-store"})]);
      if(e.status===401){router.replace("/login");return;}
      if(e.ok){const d=await e.json();setExpenses(d.expenses);}
      if(n.ok){const d=await n.json();setNotices(d.announcements);}
      if(t.ok){const d=await t.json();setClasses(d.events);}
    } finally {setLoading(false);}
  }
  useEffect(()=>{
    if(activeSection!=="home")return;
    void load();
    const refresh=()=>{if(document.visibilityState==="visible")void load(true);};
    const timer=window.setInterval(()=>{if(document.visibilityState==="visible")void load(true);},60000);
    window.addEventListener("focus",refresh);
    document.addEventListener("visibilitychange",refresh);
    return ()=>{window.clearInterval(timer);window.removeEventListener("focus",refresh);document.removeEventListener("visibilitychange",refresh);};
  },[activeSection]);
  const spent=useMemo(()=>expenses.reduce((s,x)=>s+x.amount,0),[expenses]);
  const greeting=new Date().getHours()<12?"Good morning":new Date().getHours()<17?"Good afternoon":"Good evening";
  async function addExpense(e:React.FormEvent){
    e.preventDefault();setError("");setSuccessMessage("");
    const cleanTitle=title.trim();
    const numericAmount=Number(amount);
    if(cleanTitle.length<2){setError("Enter an expense description with at least 2 characters.");return;}
    if(!Number.isSafeInteger(numericAmount)||numericAmount<1||numericAmount>100000000){setError("Enter a valid whole amount between TZS 1 and TZS 100,000,000.");return;}
    setSaving(true);
    try{
      const r=await fetch("/api/expenses",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({title:cleanTitle,amount:numericAmount,category})});
      const data=await r.json().catch(()=>({}));
      if(!r.ok)throw new Error(data.error||"Could not save expense.");
      if(!data.expense)throw new Error("The server response was incomplete. Please refresh and check your transactions.");
      setExpenses(x=>[data.expense,...x]);setTitle("");setAmount("");setCategory("Food");setModal(false);
      setSuccessMessage("Transaction saved successfully.");
    }catch(err){setError(err instanceof Error?err.message:"Could not save.");}finally{setSaving(false);}
  }
  async function confirmLogout(){setLoggingOut(true);try{await fetch("/api/auth/logout",{method:"POST"});}finally{setLogoutConfirm(false);router.replace("/login");router.refresh();setLoggingOut(false);}}
  const initials=user.name.split(" ").map(x=>x[0]).join("").slice(0,2).toUpperCase();
  const sectionLabels:Record<string,string>={media:"Media Hub",alarm:"Smart Alarm",home:"Overview",study:"Study Zone",social:"Campus Social",discover:"Campus Discovery",videos:"Video Hub",ads:"Ads & Promotions",finance:"My Finance",updates:"Notifications",analytics:"Analytics",life:"Student Life",events:"Campus Events",global:"Global Network",messages:"Campus Messenger",shield:"NEXUS Shield",ai:"SAM BOT","sam-ai":"SAM AI"};
  function navigateTo(id:string){setMoreOpen(false);if(id==="feedback"||id==="rankings"){router.push("/"+id);return;}if(id==="messages"){router.push("/messenger");return;}setActiveSection(id);window.scrollTo({top:0,behavior:"smooth"});}
  const moduleMenus:Record<string,{title:string;items:{id:string;label:string;icon:typeof LayoutDashboard}[]}> = {
    shield:{title:"Safety & Environment",items:[{id:"shield",label:"NEXUS Shield",icon:ShieldAlert},{id:"updates",label:"Campus Alerts",icon:Bell},{id:"home",label:"Overview",icon:LayoutDashboard}]},
    social:{title:"Community",items:[{id:"social",label:"Feed",icon:Users},{id:"messages",label:"Messenger",icon:MessageCircle},{id:"discover",label:"Discover",icon:Sparkles},{id:"global",label:"Global Network",icon:Globe2},{id:"events",label:"Events",icon:CalendarDays}]},
    messages:{title:"Community",items:[{id:"social",label:"Feed",icon:Users},{id:"messages",label:"Messenger",icon:MessageCircle},{id:"discover",label:"Discover",icon:Sparkles},{id:"global",label:"Global Network",icon:Globe2},{id:"events",label:"Events",icon:CalendarDays}]},
    discover:{title:"Community",items:[{id:"social",label:"Feed",icon:Users},{id:"messages",label:"Messenger",icon:MessageCircle},{id:"discover",label:"Discover",icon:Sparkles},{id:"global",label:"Global Network",icon:Globe2},{id:"events",label:"Events",icon:CalendarDays}]},
    global:{title:"Community",items:[{id:"social",label:"Feed",icon:Users},{id:"messages",label:"Messenger",icon:MessageCircle},{id:"discover",label:"Discover",icon:Sparkles},{id:"global",label:"Global Network",icon:Globe2},{id:"events",label:"Events",icon:CalendarDays}]},
    events:{title:"Community",items:[{id:"social",label:"Feed",icon:Users},{id:"messages",label:"Messenger",icon:MessageCircle},{id:"discover",label:"Discover",icon:Sparkles},{id:"global",label:"Global Network",icon:Globe2},{id:"events",label:"Events",icon:CalendarDays}]},
    study:{title:"Learning",items:[{id:"study",label:"Study Zone",icon:BookOpen},{id:"ai",label:"SAM BOT",icon:Sparkles},{id:"sam-ai",label:"SAM AI",icon:Bot},{id:"alarm",label:"Smart Alarm",icon:Clock3},{id:"home",label:"Timetable",icon:CalendarDays}]},
    alarm:{title:"Learning",items:[{id:"study",label:"Study Zone",icon:BookOpen},{id:"alarm",label:"Smart Alarm",icon:Clock3},{id:"home",label:"Timetable",icon:CalendarDays}]},
    finance:{title:"Personal Finance",items:[{id:"finance",label:"Transactions",icon:Wallet},{id:"home",label:"Overview",icon:LayoutDashboard},{id:"updates",label:"Alerts",icon:Bell}]},
    life:{title:"Student Life",items:[{id:"life",label:"Life Services",icon:Sparkles},{id:"events",label:"Campus Events",icon:CalendarDays},{id:"discover",label:"Discover",icon:Globe2}]},
    home:{title:"My Campus",items:[{id:"home",label:"Overview",icon:LayoutDashboard},{id:"study",label:"Study Zone",icon:BookOpen},{id:"finance",label:"Finance",icon:Wallet},{id:"alarm",label:"Smart Alarm",icon:Clock3},{id:"updates",label:"Updates",icon:Bell}]},
    updates:{title:"Campus Updates",items:[{id:"updates",label:"Announcements",icon:Bell},{id:"events",label:"Events",icon:CalendarDays},{id:"social",label:"Community",icon:Users}]},
    videos:{title:"Media & Community",items:[{id:"videos",label:"Video Hub",icon:Video},{id:"social",label:"Community Feed",icon:Users},{id:"discover",label:"Discover",icon:Sparkles},{id:"messages",label:"Messenger",icon:MessageCircle}]},
    ads:{title:"Business Center",items:[{id:"ads",label:"Promotions",icon:Megaphone},{id:"analytics",label:"Analytics",icon:ChartNoAxesCombined},{id:"home",label:"Overview",icon:LayoutDashboard}]},
    analytics:{title:"Business Center",items:[{id:"ads",label:"Promotions",icon:Megaphone},{id:"analytics",label:"Analytics",icon:ChartNoAxesCombined},{id:"home",label:"Overview",icon:LayoutDashboard}]},
  };
  const activeModuleMenu=moduleMenus[activeSection];

  return <main className="app-shell"><EngagementTracker/><DataUsageTracker/>
    <aside className="sidebar"><div className="brand side-brand"><span className="brand-mark"><GraduationCap size={22}/></span><span>SAMWEL <b>CAMPUS OS</b></span></div>
      <span className="side-label">WORKSPACE</span>{[{id:"home",label:"Overview",icon:LayoutDashboard},{id:"study",label:"Study Zone",icon:BookOpen},{id:"alarm",label:"Smart Alarm",icon:Clock3},{id:"shield",label:"NEXUS Shield",icon:ShieldAlert},{id:"social",label:"Campus Social",icon:Users},{id:"media",label:"Media Hub",icon:Download},{id:"discover",label:"Discover",icon:Sparkles},{id:"global",label:"Global Network",icon:Globe2},{id:"messages",label:"Messenger",icon:MessageCircle},{id:"events",label:"Campus Events",icon:CalendarDays},{id:"videos",label:"Video Hub",icon:Video},{id:"ads",label:"Ads & Promotions",icon:Megaphone},{id:"finance",label:"My Finance",icon:Wallet},{id:"life",label:"Student Life",icon:Sparkles},{id:"updates",label:"Notifications",icon:Bell},{id:"analytics",label:"Analytics",icon:ChartNoAxesCombined},{id:"rankings",label:"Student Rankings",icon:Trophy},{id:"feedback",label:"Feedback",icon:MessageSquareText}].map(item=><button key={item.id} type="button" className={`nav-item ${activeSection===item.id?"active":""}`} onClick={()=>{if(item.id==="messages"){router.push("/messenger");return;}if(item.id==="feedback"||item.id==="rankings"){router.push("/"+item.id);return;}setActiveSection(item.id);window.scrollTo({top:0,behavior:"smooth"});}}><item.icon size={18}/>{item.label}</button>)}
      {user.role==="CLASS_REP"&&<><span className="side-label">CLASS LEADERSHIP</span><a className="nav-item" href="#class-rep"><Bell size={18}/> CR notifications</a></>}{user.role==="ADMIN"&&<><span className="side-label">ADMINISTRATION</span><a className="nav-item" href="/admin"><Shield size={18}/> Control center</a></>}
      <div className="sidebar-bottom"><button type="button" className="nav-item account-nav-link" onClick={()=>router.push("/account")}><Settings size={18}/> Account settings</button><div className="support-link"><CircleHelp size={17}/> Help & support</div><div className="user-chip"><span className="avatar">{user.avatarUrl ? <img src={user.avatarUrl} alt="" /> : initials}</span><span className="user-meta"><b>{user.name}</b><small>{user.role.toLowerCase()}</small></span><button className="icon-btn" title="Sign out" onClick={()=>setLogoutConfirm(true)}><LogOut size={17}/></button></div></div>
    </aside>
    <section className="main-area"><header className="topbar"><div className="mobile-brand"><GraduationCap/> CAMPUS OS</div><div className="topbar-right"><button type="button" className={`topbar-more-trigger ${moreOpen?"is-open":""}`} aria-expanded={moreOpen} aria-haspopup="dialog" onClick={()=>setMoreOpen(v=>!v)}><Menu size={17}/><span>More spaces</span><ChevronRight size={14}/></button><CampusGlobalSearch onNavigate={navigateTo}/><span className="campus-pill"><i/> UDOM · CAMPUS</span><PushNotifications/><NotificationInbox/><PwaInstall/><span className="avatar">{initials}</span></div></header>
      <div className="page-content">
        {activeModuleMenu&&<section className="module-navigation" aria-label={activeModuleMenu.title+" menu"}>
          <div className="module-navigation-heading"><span className="eyebrow">NEXUS MODULE</span><b>{activeModuleMenu.title}</b></div>
          <div className="module-navigation-items">{activeModuleMenu.items.map(item=><button type="button" key={item.id} className={activeSection===item.id?"selected":""} aria-current={activeSection===item.id?"page":undefined} onClick={()=>navigateTo(item.id)}><item.icon size={16}/><span>{item.label}</span></button>)}</div>
        </section>}
        {successMessage&&<div className="nexus-action-success" role="status"><span>✓</span>{successMessage}<button type="button" aria-label="Dismiss message" onClick={()=>setSuccessMessage("")}><X size={15}/></button></div>}
        {activeSection==="home"&&<div className="welcome-row"><div><span className="eyebrow">{activeSection==="home"?"YOUR CAMPUS, IN SYNC":"CAMPUS WORKSPACE"}</span><div className="home-heading-line"><button type="button" className="home-theme-toggle" onClick={toggleTheme} aria-label={theme==="dark"?"Washa Light Mode":"Washa Dark Mode"} title={theme==="dark"?"Washa Light Mode":"Washa Dark Mode"}>{theme==="dark"?<Sun size={19}/>:<Moon size={19}/>}</button><h1>{activeSection==="home"?`${greeting}, ${user.name.split(" ")[0]}`:sectionLabels[activeSection]} <span>✦</span></h1></div><p>{activeSection==="home"?"Your academic life, organised in one intelligent workspace.":`Everything you need for ${sectionLabels[activeSection]?.toLowerCase()||"your campus"} in one focused space.`}</p>{activeSection==="home"&&<DigitalId user={user}/>}</div><div className="today-pill"><CalendarDays size={16}/>{new Intl.DateTimeFormat("en",{weekday:"short",day:"numeric",month:"short"} ).format(new Date())}</div></div>}
        
        {activeSection==="home"&&<>
          <nav className="home-panel-switcher" aria-label="Dashboard workspace">
            {([{id:"overview",label:"Overview",icon:LayoutDashboard},{id:"learning",label:"Learning",icon:BookOpen},{id:"finance",label:"Finance",icon:Wallet},{id:"updates",label:"Updates",icon:Bell}] as const).map(item=><button type="button" key={item.id} className={homePanel===item.id?"active":""} aria-pressed={homePanel===item.id} onClick={()=>setHomePanel(item.id)}><item.icon size={16}/><span>{item.label}</span></button>)}
          </nav>
          {homePanel==="overview"&&<div className="home-panel-content">
            <CampusGuide/>
            <CampusInsightsDashboard userName={user.name} expenses={expenses} notices={notices} classes={classes} loading={loading} onNavigate={navigateTo}/>
            <section className="hero-grid">
              <div className="hero-card"><div className="hero-top"><span><Sparkles size={15}/> CAMPUS OVERVIEW</span><span className="live-dot">SYSTEM ONLINE</span></div><h2>Make every day<br/>count.</h2><p>Stay ahead of your classes, finances and campus updates.</p><div className="hero-stats"><div><b>{expenses.length}</b><small>Expenses tracked</small></div><div><b>{notices.length}</b><small>New announcements</small></div></div></div>
              <div className="metric-card"><div className="metric-icon purple"><Wallet/></div><span className="metric-label">TOTAL RECORDED SPENDING</span><strong>{loading?"—":money(spent)}</strong><small>Based on your saved transactions</small><button className="text-action" onClick={()=>setHomePanel("finance")}>Manage spending <ArrowUpRight size={15}/></button></div>
            </section>
            <div className="home-quick-grid">
              <button type="button" onClick={()=>setHomePanel("learning")}><BookOpen/><b>Learning hub</b><small>Timetable, planner and alarms</small><ChevronRight/></button>
              <button type="button" onClick={()=>setHomePanel("finance")}><Wallet/><b>Finance hub</b><small>Transactions and daily budget</small><ChevronRight/></button>
              <button type="button" onClick={()=>setHomePanel("updates")}><Bell/><b>Campus updates</b><small>{notices.length} announcements</small><ChevronRight/></button>
            </div>
          </div>}
          {homePanel==="learning"&&<div className="home-panel-content home-data-grid">
            <section className="surface-card timetable-card"><div className="card-heading"><div><h3>Upcoming classes</h3><p>Your academic schedule</p></div><CalendarDays/></div>{classes.length===0?<div className="empty-state compact"><b>No upcoming classes assigned</b><span>Your sessions will appear here.</span></div>:classes.slice(0,6).map(c=><article className="notice" key={c.id}><span className="notice-mark"><Clock3 size={16}/></span><div><b>{c.title}</b><p>{c.courseCode||"Class session"} · {c.location||"Venue to be announced"}</p><small>{new Date(c.startsAt).toLocaleString()} – {new Date(c.endsAt).toLocaleTimeString([], {hour:"2-digit",minute:"2-digit"})}</small></div></article>)}</section>
            <section className="surface-card home-tools-box"><div className="card-heading"><div><h3>Academic tools</h3><p>Open a workspace</p></div><GraduationCap/></div><div className="home-quick-grid"><button type="button" onClick={()=>navigateTo("study")}><BookOpen/><b>Study planner</b><small>Tasks and study sessions</small><ChevronRight/></button><button type="button" onClick={()=>navigateTo("alarm")}><Clock3/><b>Smart alarm</b><small>Manage reminders</small><ChevronRight/></button></div></section>
          </div>}
          {homePanel==="finance"&&<div className="home-panel-content home-data-grid">
            <section className="surface-card"><div className="card-heading"><div><h3>Recent expenses</h3><p>Recorded spending · {money(spent)}</p></div><button type="button" className="round-action" onClick={()=>setModal(true)}><Plus size={17}/></button></div>
              {loading?<div className="empty-state">Loading transactions…</div>:expenses.length===0?<div className="empty-state"><Wallet size={25}/><b>No expenses yet</b><span>Record your first transaction.</span><button type="button" className="text-action" onClick={()=>setModal(true)}>Add expense <ChevronRight size={15}/></button></div>:<div className="transaction-list">{expenses.slice(0,10).map(x=><div className="transaction" key={x.id}><span className="transaction-icon"><Wallet size={17}/></span><span className="transaction-name"><b>{x.title}</b><small>{x.category} · {new Date(x.createdAt).toLocaleDateString()}</small></span><strong>−{money(x.amount)}</strong></div>)}</div>}
            </section>
            <section className="surface-card"><div className="card-heading"><div><h3>Daily budget</h3><p>Personal spending overview</p></div><Activity/></div><DailyIntelligence/></section>
          </div>}
          {homePanel==="updates"&&<div className="home-panel-content home-data-grid">
            <section className="surface-card"><div className="card-heading"><div><h3>Campus announcements</h3><p>Official campus updates</p></div><Bell/></div>{notices.length===0?<div className="empty-state compact"><b>You're all caught up</b><span>Verified announcements appear here.</span></div>:<div className="notice-list">{notices.map(n=><article className="notice" key={n.id}><span className="notice-mark"><BookOpen size={16}/></span><div><b>{n.title}</b><p>{n.body}</p><small>Campus Administration · {new Date(n.createdAt).toLocaleString()}</small></div></article>)}</div>}</section>
            <section className="surface-card"><div className="card-heading"><div><h3>Next classes</h3><p>Schedule snapshot</p></div><CalendarDays/></div>{classes.length===0?<div className="empty-state compact"><b>No classes scheduled</b></div>:classes.slice(0,5).map(c=><article className="notice" key={c.id}><span className="notice-mark"><Clock3 size={16}/></span><div><b>{c.title}</b><p>{c.courseCode||"Class session"} · {c.location||"TBA"}</p><small>{new Date(c.startsAt).toLocaleString()}</small></div></article>)}</section>
          </div>}
        </>}
        {activeSection==="study"&&<StudyPlanner/>}
        {activeSection==="ai"&&<SamBotControlCenter/>}
        {activeSection==="sam-ai"&&<NexusAIStudy/>}
        {activeSection==="alarm"&&<AlarmSystem/>}\n        {activeSection==="shield"&&<NexusShield/>}
        {activeSection==="discover"&&<CampusDiscoveryHub user={user} notices={notices}/> }
        {activeSection==="social"&&<><SocialFeed user={user}/>{user.role==="CLASS_REP"?<ClassRepPanel/>:<ClassMessages/>}</>}
        
        {activeSection==="media"&&<><div className="section-title"><div><span className="eyebrow">PERSONAL MEDIA WORKSPACE</span><h2>NEXUS Media Hub</h2></div></div><NexusMediaHub/></> }
        {activeSection==="global"&&<GlobalCampusNetwork/>}
        {activeSection==="messages"&&<CampusMessenger currentUser={{id:user.id,name:user.name}}/>}
        {activeSection==="events"&&<CampusEventsHub user={user}/> }
        {activeSection==="life"&&<StudentLifeHub user={user}/>}
        {activeSection==="videos"&&<CampusVideoHub/>}
        {activeSection==="ads"&&<BusinessCenter role={user.role}/>}
        {activeSection==="analytics"&&<EngagementAnalytics role={user.role}/>}
        {activeSection==="finance"&&<><StudentFinance/><DailyIntelligence/><div className="section-title" id="finance"><div><span className="eyebrow">PERSONAL MANAGEMENT</span><h2>My Finance</h2></div><span className="secure-tag">{money(spent)}</span></div><section className="surface-card"><div className="card-heading"><h3>All transactions</h3><button className="round-action" onClick={()=>setModal(true)}><Plus/></button></div><div className="transaction-list">{expenses.map(x=><div className="transaction" key={x.id}><span className="transaction-icon"><Wallet/></span><span className="transaction-name"><b>{x.title}</b><small>{x.category} · {new Date(x.createdAt).toLocaleDateString()}</small></span><strong>−{money(x.amount)}</strong></div>)}</div></section></>}
        {activeSection==="updates"&&<><div className="section-title"><div><span className="eyebrow">OFFICIAL CAMPUS FEED</span><h2>Notifications & updates</h2></div></div><section className="surface-card">{notices.length===0?<div className="empty-state"><Bell/><b>No announcements yet</b></div>:notices.map(n=><article className="notice" key={n.id}><span className="notice-mark"><BookOpen/></span><div><b>{n.title}</b><p>{n.body}</p><small>{new Date(n.createdAt).toLocaleString()}</small></div></article>)}</section></>}
        <footer className="app-footer">© {new Date().getFullYear()} SAMWEL CAMPUS OS <span>ENGINEERED FOR BETTER CAMPUS LIFE</span></footer>
      </div>
    </section>
    <nav className="mobile-bottom-nav" aria-label="Primary navigation">
      {[{id:"study",label:"Study",icon:BookOpen},{id:"finance",label:"Finance",icon:Wallet},{id:"shield",label:"NEXUS Shield",icon:ShieldAlert},{id:"social",label:"Community",icon:Users}].map(item=><button type="button" key={item.id} className={`mobile-nav-item ${activeSection===item.id?"active":""}`} onClick={()=>navigateTo(item.id)}><item.icon size={19}/><span>{item.label}</span></button>)}
      <button type="button" className={`mobile-nav-item ${moreOpen||!["discover","study","social","shield"].includes(activeSection)?"active":""}`} aria-expanded={moreOpen} onClick={()=>setMoreOpen(v=>!v)}><span className="mobile-more-glyph">···</span><span>More</span></button>
    </nav>
    {moreOpen&&<div className="more-sheet-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setMoreOpen(false);}}><section className="more-sheet" role="dialog" aria-modal="true" aria-label="More campus services"><div className="more-sheet-handle"/><div className="more-sheet-heading"><div><span className="eyebrow">CAMPUS SERVICES</span><h2>More spaces</h2></div><button type="button" className="icon-btn" aria-label="Close menu" onClick={()=>setMoreOpen(false)}><X size={19}/></button></div><div className="more-space-groups">
          {[
            {title:"CAMPUS",description:"Your daily campus essentials",items:[{id:"home",label:"Overview",hint:"Your personal campus dashboard",icon:LayoutDashboard},{id:"shield",label:"NEXUS Shield",hint:"Weather, hazards and emergency support",icon:ShieldAlert},{id:"discover",label:"Campus Discovery",hint:"Explore campus resources",icon:Sparkles},{id:"events",label:"Campus Events",hint:"Discover & organize",icon:CalendarDays},{id:"videos",label:"Video Hub",hint:"Watch & publish",icon:Video}]},
            {title:"COMMUNITY",description:"People, conversations and updates",items:[{id:"social",label:"Campus Social",hint:"Campus posts and discussions",icon:Users},{id:"messages",label:"Campus Messenger",hint:"Private student chats",icon:MessageCircle},{id:"global",label:"Global Network",hint:"Connect across borders",icon:Globe2},{id:"updates",label:"Notifications",hint:"Campus announcements",icon:Bell}]},
            {title:"TOOLS & SERVICES",description:"Stay organised and manage activities",items:[{id:"media",label:"NEXUS Media Hub",hint:"Status saver & online downloader",icon:Download},{id:"alarm",label:"Smart Alarm",hint:"Reminders and wake-up alarms",icon:Clock3},{id:"study",label:"Study Zone",hint:"Plan your learning",icon:BookOpen},{id:"ai",label:"SAM BOT",hint:"NEXUS operating intelligence, system monitoring and approved workflows",icon:Sparkles},{id:"sam-ai",label:"SAM AI",hint:"General-purpose AI for questions, writing, research and coding",icon:Bot},{id:"finance",label:"My Finance",hint:"Track your spending",icon:Wallet},{id:"life",label:"Student Life",hint:"Student tools and services",icon:Sparkles},{id:"ads",label:"Ads & Promotions",hint:"Business campaigns",icon:Megaphone},{id:"analytics",label:"Analytics",hint:"Engagement insights",icon:ChartNoAxesCombined},{id:"rankings",label:"Student Rankings",hint:"Campus contributors leaderboard",icon:Trophy},{id:"feedback",label:"Feedback & Suggestions",hint:"Share ideas and report issues",icon:MessageSquareText}]}
          ].map(group=><section className="more-space-group" key={group.title}><div className="more-space-group-heading"><b>{group.title}</b><span>{group.description}</span></div><div className="more-sheet-grid">{group.items.map(item=><button type="button" key={item.id} className={`more-sheet-item ${activeSection===item.id?"chosen":""}`} onClick={()=>navigateTo(item.id)}><span><item.icon size={19}/></span><b>{item.label}</b><small>{item.hint}</small><ChevronRight size={15}/></button>)}</div></section>)}
          <section className="more-space-group"><div className="more-space-group-heading"><b>ACCOUNT</b><span>Profile and access</span></div><button type="button" className="more-sheet-item more-account-item" onClick={()=>{setMoreOpen(false);router.push("/account");}}><span><Settings size={19}/></span><b>Account settings</b><small>Profile & security</small><ChevronRight size={15}/></button></section>
        </div><button type="button" className="more-logout" onClick={()=>setLogoutConfirm(true)}><LogOut size={17}/> Sign out</button></section></div>}
    {logoutConfirm&&<div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget&&!loggingOut)setLogoutConfirm(false)}}><section className="modal-card" role="dialog" aria-modal="true" aria-labelledby="logout-confirm-title"><div className="modal-heading"><div><span className="eyebrow">ACCOUNT SECURITY</span><h2 id="logout-confirm-title">Unataka kutoka NEXUS?</h2><p className="nexus-form-hint">Utahitaji kuingia tena kwa kutumia email na password yako ili kuendelea kutumia akaunti yako.</p></div><button type="button" className="icon-btn" aria-label="Funga uthibitisho" disabled={loggingOut} onClick={()=>setLogoutConfirm(false)}><X/></button></div><div className="nexus-entry-actions"><button type="button" className="nexus-cancel-btn" disabled={loggingOut} onClick={()=>setLogoutConfirm(false)}>Ghairi</button><button type="button" className="primary-btn" disabled={loggingOut} onClick={()=>void confirmLogout()}>{loggingOut?"Inatoka…":"Ndiyo, Logout"}</button></div></section></div>}\n    {modal&&<div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget&&!saving)setModal(false)}}><form className="modal-card nexus-entry-form" role="dialog" aria-modal="true" aria-labelledby="expense-entry-title" onSubmit={addExpense}><div className="modal-heading"><div><span className="eyebrow">PERSONAL FINANCE · NEW ENTRY</span><h2 id="expense-entry-title">Record an expense</h2><p className="nexus-form-hint">Add a transaction to your personal spending record.</p></div><button type="button" className="icon-btn" aria-label="Close expense form" disabled={saving} onClick={()=>setModal(false)}><X/></button></div><div className="nexus-entry-fields"><label>Expense description<input required minLength={2} maxLength={100} value={title} onChange={e=>{setTitle(e.target.value);setError("");}} placeholder="e.g. Lunch at cafeteria"/></label><label>Amount in TZS<input required type="number" inputMode="numeric" min="1" max="100000000" step="1" value={amount} onChange={e=>{setAmount(e.target.value);setError("");}} placeholder="5000"/></label><label>Category<select value={category} onChange={e=>setCategory(e.target.value)}>{["Food","Transport","Study","Shopping","Accommodation","Other"].map(c=><option key={c}>{c}</option>)}</select></label></div>{error&&<p className="form-error" role="alert">{error}</p>}<div className="nexus-entry-actions"><button type="button" className="nexus-cancel-btn" disabled={saving} onClick={()=>setModal(false)}>Cancel</button><button className="primary-btn" disabled={saving}>{saving?"Saving securely…":"Save transaction"}</button></div></form></div>}
  </main>;
}