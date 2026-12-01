"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";

type Product = { id: string; name: string; volumeMl: number; retailPriceTzs: number | null; packDescription?: string | null };
type CartLine = { productId: string; quantity: number };
type Order = { id: string; orderNumber: string; status: string; totalTzs: number; createdAt: string; items?: { quantity: number; product: { name: string; volumeMl: number } }[] };

const api = (process.env.NEXT_PUBLIC_API_URL || "").replace(/\/+$/, "");
const money = (value: number) => "TSh " + value.toLocaleString("en-TZ");
const size = (ml: number) => ml >= 1000 ? ml / 1000 + "L" : ml + "ml";

export default function CheckoutPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [cart, setCart] = useState<CartLine[]>([]);
  const [authMode, setAuthMode] = useState<"register" | "login">("register");
  const [user, setUser] = useState<{ name: string; email: string } | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch(api + "/api/products").then(r => r.json()).then(r => setProducts(Array.isArray(r.products) ? r.products : [])).catch(() => setNotice("Imeshindikana kupakia bidhaa. Tafadhali jaribu tena."));
    try { const saved = localStorage.getItem("crystal-cart"); if (saved) setCart(JSON.parse(saved)); } catch { /* ignore invalid local cart */ }
  }, []);

  useEffect(() => { try { localStorage.setItem("crystal-cart", JSON.stringify(cart)); } catch { /* storage unavailable */ } }, [cart]);

  const productMap = useMemo(() => new Map(products.map(p => [p.id, p])), [products]);
  const total = cart.reduce((sum, line) => sum + (productMap.get(line.productId)?.retailPriceTzs || 0) * line.quantity, 0);
  const add = (id: string) => setCart(old => { const found = old.find(x => x.productId === id); return found ? old.map(x => x.productId === id ? { ...x, quantity: Math.min(10000, x.quantity + 1) } : x) : [...old, { productId: id, quantity: 1 }]; });
  const change = (id: string, quantity: number) => setCart(old => quantity <= 0 ? old.filter(x => x.productId !== id) : old.map(x => x.productId === id ? { ...x, quantity: Math.min(10000, Math.floor(quantity)) } : x));

  async function submitAuth(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true); setNotice("");
    const data = new FormData(e.currentTarget);
    const payload: Record<string, string> = { email: String(data.get("email") || ""), password: String(data.get("password") || "") };
    if (authMode === "register") { payload.name = String(data.get("name") || ""); payload.phone = String(data.get("phone") || ""); }
    try {
      const response = await fetch(api + "/api/auth/" + (authMode === "register" ? "register" : "login"), { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "include", body: JSON.stringify(payload) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Imeshindikana kuingia.");
      setUser(result.user); setNotice("Umeingia. Sasa unaweza kutuma oda."); loadOrders();
    } catch (error) { setNotice(error instanceof Error ? error.message : "Hitilafu ya mtandao."); }
    finally { setBusy(false); }
  }

  async function loadOrders() {
    try { const response = await fetch(api + "/api/orders", { credentials: "include" }); if (response.ok) { const result = await response.json(); setOrders(Array.isArray(result.orders) ? result.orders : []); } } catch { /* order history can retry */ }
  }

  async function submitOrder(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); if (!user) { setNotice("Tengeneza akaunti au ingia kwanza."); return; }
    if (!cart.length) { setNotice("Kikapu hakina bidhaa."); return; }
    setBusy(true); setNotice("");
    const data = new FormData(e.currentTarget);
    const body = { items: cart, deliveryAddress: String(data.get("address") || ""), phone: String(data.get("phone") || ""), note: String(data.get("note") || ""), paymentMethod: String(data.get("payment") || "CASH_ON_DELIVERY") };
    try {
      const response = await fetch(api + "/api/orders", { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "include", body: JSON.stringify(body) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Oda haikukamilika.");
      setCart([]); setNotice("Oda imepokelewa. Namba ya oda: " + result.order.orderNumber); await loadOrders();
    } catch (error) { setNotice(error instanceof Error ? error.message : "Hitilafu ya mtandao."); }
    finally { setBusy(false); }
  }

  return <main className="checkoutPage">
    <header className="checkoutHeader"><a href="/">← CRYSTAL COLD WATER</a><h1>Kikapu na oda</h1><span>{user ? "Karibu, " + user.name : "Akaunti ya mteja"}</span></header>
    <div className="checkoutLayout">
      <section className="checkoutProducts"><h2>Chagua bidhaa</h2><p>Bidhaa na bei huonyeshwa kulingana na taarifa zilizowekwa na kampuni.</p>
        {products.length ? products.map(p => <article className="checkoutProduct" key={p.id}><div><strong>{p.name} · {size(p.volumeMl)}</strong><small>{p.packDescription || "Maji ya kunywa"}</small><b>{p.retailPriceTzs == null ? "Bei kwa mawasiliano" : money(p.retailPriceTzs)}</b></div><button type="button" disabled={p.retailPriceTzs == null} onClick={() => add(p.id)}>Ongeza +</button></article>) : <p>Hakuna bidhaa zilizochapishwa kwa sasa.</p>}
      </section>
      <section className="checkoutPanel"><h2>Kikapu chako</h2>
        {!cart.length && <p>Kikapu bado hakina bidhaa.</p>}
        {cart.map(line => { const p = productMap.get(line.productId); if (!p) return null; return <div className="cartLine" key={line.productId}><span>{p.name} · {size(p.volumeMl)}</span><div><button type="button" onClick={() => change(p.id, line.quantity - 1)} aria-label="Punguza">−</button><input aria-label="Idadi" type="number" min="1" max="10000" value={line.quantity} onChange={e => change(p.id, Number(e.target.value))}/><button type="button" onClick={() => change(p.id, line.quantity + 1)} aria-label="Ongeza">+</button></div><b>{p.retailPriceTzs == null ? "—" : money(p.retailPriceTzs * line.quantity)}</b></div>; })}
        <div className="cartTotal"><span>Jumla ya bidhaa</span><strong>{money(total)}</strong></div>
        {!user ? <div className="authBox"><h3>{authMode === "register" ? "Fungua akaunti" : "Ingia kwenye akaunti"}</h3><div className="authTabs"><button type="button" className={authMode === "register" ? "active" : ""} onClick={() => setAuthMode("register")}>Jisajili</button><button type="button" className={authMode === "login" ? "active" : ""} onClick={() => setAuthMode("login")}>Ingia</button></div>
          <form onSubmit={submitAuth}>{authMode === "register" && <><label>Jina kamili<input name="name" minLength={2} maxLength={100} required placeholder="Jina lako"/></label><label>Simu<input name="phone" minLength={7} maxLength={30} required placeholder="+255..."/></label></>}<label>Email<input name="email" type="email" required placeholder="name@example.com"/></label><label>Password<input name="password" type="password" minLength={authMode === "register" ? 10 : 1} maxLength={72} required placeholder={authMode === "register" ? "Angalau herufi 10" : "Password yako"}/></label><button className="checkoutSubmit" disabled={busy}>{busy ? "Subiri..." : authMode === "register" ? "Jisajili na uendelee" : "Ingia"}</button></form>
        </div> : <form className="orderForm" onSubmit={submitOrder}><h3>Taarifa za delivery</h3><label>Simu ya kupigiwa<input name="phone" minLength={7} maxLength={30} defaultValue="" required placeholder="+255..."/></label><label>Anuani / eneo<input name="address" minLength={5} maxLength={500} required placeholder="Mtaa, eneo, Arusha"/></label><label>Njia ya malipo<select name="payment" defaultValue="CASH_ON_DELIVERY"><option value="CASH_ON_DELIVERY">Cash wakati wa delivery</option><option value="CASH_ON_PICKUP">Cash wakati wa kuchukua</option><option value="MPESA">M-Pesa</option><option value="MIXX_BY_YAS">Mixx by Yas</option><option value="AIRTEL_MONEY">Airtel Money</option><option value="HALOPESA">HaloPesa</option><option value="BANK_TRANSFER">Bank transfer</option></select></label><label>Maelezo ya ziada<textarea name="note" maxLength={500} rows={3} placeholder="Maelekezo ya oda (si lazima)"/></label><button className="checkoutSubmit" disabled={busy || !cart.length}>{busy ? "Inatuma oda..." : "Thibitisha oda"}</button><button type="button" className="plainButton" onClick={() => { setUser(null); setOrders([]); }}>Toka kwenye akaunti</button></form>}
        {notice && <p className="checkoutNotice" role="status">{notice}</p>}
      </section>
    </div>
    {user && <section className="orderHistory"><h2>Oda zako za awali</h2>{orders.length ? orders.map(order => <article key={order.id}><div><strong>#{order.orderNumber}</strong><small>{new Date(order.createdAt).toLocaleString("sw-TZ")}</small></div><span>{order.status}</span><b>{money(order.totalTzs)}</b></article>) : <p>Bado huna oda zilizopita.</p>}</section>}
  </main>;
}
