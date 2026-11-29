"use client";
import { useEffect, useState } from "react";
const products = [
  { size: "500ml", detail: "Convenient personal refreshment", price: "Price on request" },
  { size: "1L", detail: "Everyday hydration", price: "Price on request" },
  { size: "1.5L", detail: "For home, travel and sharing", price: "Price on request" },
  { size: "5L", detail: "Family-size water pack", price: "Price on request" },
  { size: "10L", detail: "Large-volume water option", price: "Price on request" },
  { size: "20L", detail: "Bulk water for homes and offices", price: "Price on request" }
];

export default function CustomerHome() {
  const [company,setCompany] = useState<any>(null);
  useEffect(() => { const api=(process.env.NEXT_PUBLIC_API_URL || "").replace(/\/+$/, ""); fetch(api+"/api/company").then(r=>r.json()).then(r=>setCompany(r.company)).catch(()=>{}); }, []);
  const companyName = company?.companyName || "CRYSTAL COLD WATER COMPANY";
  return (
    <main>
      <header className="nav">
        <a className="brand" href="#">{company?.logoUrl ? <img src={company.logoUrl} alt={companyName} style={{width:34,height:34,objectFit:"contain"}}/> : <span className="drop">◈</span>} {companyName} <small>COLD WATER</small></a>
        <nav><a href="#products">Products</a><a href="#about">Our Company</a><a href="#contact">Contact</a></nav>
        <a className="navCta" href="#order">Place an order</a>
      </header>
      <section className="hero">
        <div className="heroCopy">
          <p className="eyebrow">PURE WATER. RELIABLE SUPPLY.</p>
          <h1>Refreshment you can <em>trust.</em></h1>
          <p className="lead">{company?.tagline || company?.description || "Quality-focused bottled water production and dependable supply from Moshono, Arusha."}</p>
          <div className="actions"><a className="primary" href="#order">Order water <span>↗</span></a><a className="secondary" href="#products">Explore products</a></div>
          <p className="location">MOSHONO · ARUSHA · TANZANIA</p>
        </div>
        <div className="heroVisual" aria-label="Water-inspired decorative artwork"><div className="orb orbOne"/><div className="orb orbTwo"/><div className="bottle"><div className="cap"/><div className="bottleLabel">CRYSTAL<strong>PURE WATER</strong><small>REFRESH YOUR DAY</small></div></div><div className="spark">✦</div></div>
      </section>
      <section className="trust"><div><strong>Locally produced</strong><span>Made in Arusha</span></div><div><strong>Multiple pack sizes</strong><span>Options for different needs</span></div><div><strong>Business supply</strong><span>Retail and wholesale enquiries</span></div></section>
      <section id="products" className="section"><div className="sectionHead"><div><p className="eyebrow">OUR RANGE</p><h2>Water for every occasion.</h2></div><p>Choose a pack size and contact our team for current pricing, availability and order quantities.</p></div><div className="products">{products.map((p) => <article className="product" key={p.size}><div className="productArt"><span>CRYSTAL</span><div className="miniBottle"><i/></div><b>{p.size}</b></div><div className="productInfo"><h3>{p.size} water</h3><p>{p.detail}</p><div className="productFoot"><span>{p.price}</span><a href="#order" aria-label={`Enquire about ${p.size}`}>↗</a></div></div></article>)}</div></section>
      <section id="about" className="about"><p className="eyebrow">ABOUT CRYSTAL</p><h2>{company?.tagline || "Committed to quality, freshness and dependable service."}</h2><p>{company?.description || companyName+" is a water manufacturing business based in Moshono, Arusha."}</p><a href={company?.whatsapp ? "https://wa.me/"+company.whatsapp.replaceAll("+","").replaceAll(" ","").replaceAll("-","") : "#contact"}>Talk to our team ↗</a></section>
      <section id="order" className="order"><div><p className="eyebrow">MAKE AN ENQUIRY</p><h2>Need water for your home or business?</h2><p>Send an order enquiry. Our team can confirm product availability, pricing, payment arrangements and delivery options.</p></div><form action="mailto:" method="get"><label>Your name<input name="name" required placeholder="Full name"/></label><label>Phone number<input name="phone" required placeholder="+255..."/></label><label>Product<select name="product" defaultValue=""><option value="" disabled>Select pack size</option>{products.map(p=><option key={p.size}>{p.size}</option>)}</select></label><label>Quantity<input name="quantity" type="number" min="1" placeholder="e.g. 10"/></label><label className="wide">Delivery area / message<textarea name="message" rows={3} placeholder="Tell us your location and requirements"/></label><button type="submit">Send enquiry ↗</button><small>Enquiry form is a visual starter. Connect a verified backend endpoint before accepting live orders.</small></form></section>
      <footer id="contact"><a className="brand" href="#"><span className="drop">◈</span> {companyName}</a><p>{company?.address || "Moshono, Arusha, Tanzania"}</p><p>{company?.phone || ""} {company?.contactEmail || ""} {company?.whatsapp || ""}</p><p>{company?.openingHours || ""}</p><span>© {new Date().getFullYear()} CRYSTAL COLD WATER COMPANY</span></footer>
    </main>
  );
}
