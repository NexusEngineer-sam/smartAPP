const metrics = [
  ["Orders today", "—", "Awaiting live data"],
  ["Sales today", "—", "Connect payment records"],
  ["Production output", "—", "Record production batches"],
  ["Low stock items", "—", "Inventory not connected"]
];
const tasks = [
  ["New orders", "Review and confirm incoming customer orders", "Orders"],
  ["Production batches", "Record batch output and quality checks", "Production"],
  ["Inventory", "Manage finished goods and stock movements", "Inventory"],
  ["Payments", "Reconcile mobile money, bank and cash records", "Finance"],
  ["Deliveries", "Assign drivers and update delivery progress", "Delivery"],
  ["Reports", "Review sales, stock and operating performance", "Reports"]
];
export default function AdminHome() {
  return <main className="shell">
    <aside className="sidebar"><a className="brand" href="#"><span>◈</span><b>CRYSTAL</b><small>ADMIN CONSOLE</small></a><p className="sideLabel">WORKSPACE</p><a className="active" href="#">▦ &nbsp; Overview</a>{tasks.map(t=><a key={t[0]} href={`#${t[0].toLowerCase().replaceAll(" ","-")}`}>◇ &nbsp; {t[0]}</a>)}<div className="sideBottom"><span>COMPANY LOCATION</span><b>Moshono, Arusha</b><small>Tanzania</small></div></aside>
    <section className="main"><header><div><p className="crumb">CRYSTAL COLD WATER / WORKSPACE</p><h1>Operations overview</h1><p className="sub">A central view of manufacturing, orders and distribution.</p></div><div className="profile"><span>◉</span><div><b>Administrator</b><small>Role-based access pending</small></div></div></header>
      <div className="notice"><b>Setup mode</b><span>Live business data is not connected yet. Metrics below are placeholders and must not be treated as actual company figures.</span></div>
      <div className="metrics">{metrics.map(m=><article key={m[0]}><span>{m[0]}</span><strong>{m[1]}</strong><small>{m[2]}</small></article>)}</div>
      <div className="sectionTitle"><div><p className="kicker">OPERATIONS</p><h2>Manage your business</h2></div><span>MODULE DIRECTORY</span></div>
      <div className="modules">{tasks.map((t,i)=><article id={t[0].toLowerCase().replaceAll(" ","-")} key={t[0]}><div className="moduleIcon">{["↗","▤","▦","◉","⇢","▥"][i]}</div><div><h3>{t[0]}</h3><p>{t[1]}</p><span>{t[2]} module · planned</span></div><b>↗</b></article>)}</div>
      <footer>CRYSTAL COLD WATER COMPANY <span>INTERNAL MANAGEMENT SYSTEM · FOUNDATION BUILD</span></footer>
    </section>
  </main>;
}
