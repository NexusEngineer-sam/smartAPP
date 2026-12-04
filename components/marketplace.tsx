"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { BadgeCheck, BookOpen, Camera, CheckCircle2, ChevronDown, Clock3, Filter, Heart, MapPin, MessageCircle, Plus, Search, ShoppingBag, Tag, X } from "lucide-react";

type Listing = {
  id: string; title: string; description: string; category: string; priceTzs: number;
  condition: "NEW" | "LIKE_NEW" | "USED"; imageUrl: string | null; contact: string;
  status: "ACTIVE" | "SOLD" | "REMOVED"; createdAt: string; sellerId: string;
  seller: { id: string; name: string; avatarUrl: string | null; university: string | null };
};
type CurrentUser = { id: string; name: string; role: string };
const categories = ["All", "Electronics", "Books", "Clothing", "Accommodation", "Services", "Other"];
const money = (amount: number) => new Intl.NumberFormat("en-TZ", { style: "currency", currency: "TZS", maximumFractionDigits: 0 }).format(amount);
const conditionLabel = (value: Listing["condition"]) => value === "NEW" ? "Mpya" : value === "LIKE_NEW" ? "Kama mpya" : "Imetumika";

export default function Marketplace({ user }: { user: CurrentUser }) {
  const [items, setItems] = useState<Listing[]>([]);
  const [category, setCategory] = useState("All");
  const [query, setQuery] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [mine, setMine] = useState(0);
  const [form, setForm] = useState({ title: "", description: "", category: "Electronics", priceTzs: "", condition: "USED", imageUrl: "", contact: "" });

  const load = useCallback(async () => {
    const params = new URLSearchParams();
    if (category !== "All") params.set("category", category);
    if (query.trim()) params.set("q", query.trim());
    const response = await fetch("/api/marketplace?" + params.toString(), { cache: "no-store" });
    if (response.status === 401) { setError("Tafadhali ingia tena kwenye akaunti yako."); return; }
    const data = await response.json();
    if (response.ok) { setItems(data.listings || []); setMine(data.mine || 0); }
    else setError(data.error || "Imeshindikana kupakia bidhaa.");
  }, [category, query]);

  useEffect(() => { const timer = window.setTimeout(() => { void load(); }, 180); return () => window.clearTimeout(timer); }, [load]);

  const grouped = useMemo(() => items, [items]);
  async function createListing(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setError(""); setMessage("");
    try {
      const response = await fetch("/api/marketplace", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...form, priceTzs: Number(form.priceTzs), imageUrl: form.imageUrl.trim() || undefined }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Imeshindikana kuweka bidhaa.");
      setForm({ title: "", description: "", category: "Electronics", priceTzs: "", condition: "USED", imageUrl: "", contact: "" });
      setShowForm(false); setMessage("Bidhaa yako imewekwa sokoni."); await load();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Kuna hitilafu."); }
    finally { setBusy(false); }
  }
  async function markSold(id: string) {
    const response = await fetch("/api/marketplace", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, status: "SOLD" }) });
    if (response.ok) { setMessage("Bidhaa imewekwa alama ya kuuzwa."); await load(); }
    else { const data = await response.json(); setError(data.error || "Imeshindikana."); }
  }
  function contactSeller(contact: string) {
    const value = contact.trim();
    if (/^https:\/\//i.test(value)) window.open(value, "_blank", "noopener,noreferrer");
    else if (value.includes("@")) window.location.href = "mailto:" + value;
    else window.location.href = "https://wa.me/" + value.replace(/[^0-9]/g, "");
  }

  return <section className="nexus-marketplace">
    <header className="marketplace-hero">
      <div className="marketplace-hero-copy"><span className="eyebrow">NEXUS • CAMPUS COMMERCE</span><h1>Marketplace<span>.</span></h1><p>Nunua, uza na pata huduma kutoka kwa wanafunzi wenzako.</p>
        <div className="marketplace-trust"><span><BadgeCheck size={15}/> Jamii ya wanafunzi</span><span><ShieldCheckIcon/> Wasiliana moja kwa moja</span></div>
      </div>
      <div className="marketplace-hero-art"><ShoppingBag size={44}/><span>BUY · SELL · CONNECT</span></div>
    </header>
    <div className="marketplace-toolbar">
      <label className="marketplace-search"><Search size={18}/><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Tafuta laptop, vitabu, huduma…"/></label>
      <button type="button" className="marketplace-add" onClick={() => { setShowForm(true); setError(""); }}><Plus size={18}/> <span>Weka bidhaa</span></button>
    </div>
    <div className="marketplace-categories" aria-label="Product categories">{categories.map(item => <button type="button" key={item} className={category === item ? "selected" : ""} onClick={() => setCategory(item)}>{item}</button>)}</div>
    <div className="marketplace-summary"><div><b>Bidhaa zinazopatikana</b><span>{grouped.length} · matangazo {mine} yako</span></div><span><Filter size={14}/> {category === "All" ? "Makundi yote" : category}</span></div>
    {message && <div className="marketplace-message"><CheckCircle2 size={16}/>{message}<button type="button" onClick={() => setMessage("")} aria-label="Funga"><X size={14}/></button></div>}
    {error && <div className="marketplace-error" role="alert">{error}<button type="button" onClick={() => setError("")}><X size={14}/></button></div>}
    {grouped.length === 0 ? <div className="marketplace-empty"><ShoppingBag size={34}/><b>Bado hakuna bidhaa hapa</b><span>Jaribu kundi jingine au weka bidhaa yako ya kwanza.</span><button type="button" onClick={() => setShowForm(true)}>Weka bidhaa <Plus size={16}/></button></div> :
      <div className="marketplace-grid">{grouped.map(item => <article className="marketplace-card" key={item.id}>
        <div className="marketplace-image">{item.imageUrl ? <img src={item.imageUrl} alt={item.title} loading="lazy"/> : <div className="marketplace-image-placeholder"><ShoppingBag size={35}/><span>NEXUS MARKET</span></div>}
          <span className="marketplace-category-tag">{item.category}</span>{item.sellerId === user.id && <span className="marketplace-own-tag">YAKO</span>}
        </div>
        <div className="marketplace-card-body"><div className="marketplace-card-price">{money(item.priceTzs)}{item.priceTzs === 0 && <small> Bure</small>}</div><h3>{item.title}</h3><p>{item.description}</p>
          <div className="marketplace-item-meta"><span><Tag size={13}/>{conditionLabel(item.condition)}</span><span><Clock3 size={13}/>{new Date(item.createdAt).toLocaleDateString("sw-TZ")}</span></div>
          <div className="marketplace-seller"><span className="marketplace-seller-avatar">{item.seller.avatarUrl ? <img src={item.seller.avatarUrl} alt=""/> : item.seller.name.slice(0,1).toUpperCase()}</span><span><b>{item.seller.name}</b><small>{item.seller.university || "NEXUS student"}</small></span></div>
          <div className="marketplace-card-actions">{item.sellerId === user.id ? <button type="button" className="marketplace-sold-btn" onClick={() => void markSold(item.id)}>Mark as sold <CheckCircle2 size={15}/></button> : <button type="button" onClick={() => contactSeller(item.contact)}><MessageCircle size={16}/> Wasiliana na muuzaji</button>}</div>
        </div>
      </article>)}</div>}
    {showForm && <div className="marketplace-modal-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) setShowForm(false); }}><form className="marketplace-modal" onSubmit={createListing}>
      <div className="marketplace-modal-heading"><div><span className="eyebrow">SELL ON NEXUS</span><h2>Weka bidhaa sokoni</h2></div><button type="button" onClick={() => setShowForm(false)} aria-label="Funga"><X/></button></div>
      <label>Jina la bidhaa<input required minLength={3} maxLength={120} value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} placeholder="Mf. HP EliteBook 840"/></label>
      <label>Maelezo<textarea required minLength={8} maxLength={1500} rows={4} value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} placeholder="Eleza hali na sifa za bidhaa…"/></label>
      <div className="marketplace-form-row"><label>Kundi<select value={form.category} onChange={e => setForm({ ...form, category: e.target.value })}>{categories.filter(x => x !== "All").map(x => <option key={x}>{x}</option>)}</select></label><label>Bei (TZS)<input required type="number" min="0" max="1000000000" step="1" value={form.priceTzs} onChange={e => setForm({ ...form, priceTzs: e.target.value })} placeholder="150000"/></label></div>
      <div className="marketplace-form-row"><label>Hali ya bidhaa<select value={form.condition} onChange={e => setForm({ ...form, condition: e.target.value })}><option value="NEW">Mpya</option><option value="LIKE_NEW">Kama mpya</option><option value="USED">Imetumika</option></select></label><label>Mawasiliano<input required maxLength={120} value={form.contact} onChange={e => setForm({ ...form, contact: e.target.value })} placeholder="Namba ya WhatsApp"/></label></div>
      <label>Kiungo cha picha (HTTPS, hiari)<input type="url" value={form.imageUrl} onChange={e => setForm({ ...form, imageUrl: e.target.value })} placeholder="https://…"/></label>
      <p className="marketplace-form-note">Usiweke taarifa nyeti. Hakikisha mnunuzi amekagua bidhaa kabla ya kulipa. NEXUS haihifadhi malipo ya mnunuzi kwa sasa.</p>
      {error && <p className="marketplace-error">{error}</p>}<button className="marketplace-submit" disabled={busy}>{busy ? "Inahifadhi…" : "Chapisha bidhaa"}</button>
    </form></div>}
  </section>;
}

function ShieldCheckIcon() { return <BadgeCheck size={15}/>; }
