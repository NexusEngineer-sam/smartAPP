"use client";

import { useState } from "react";
import { BellRing, BellOff, CheckCircle2, X, Smartphone, ShieldCheck, AlertTriangle } from "lucide-react";

function base64ToBytes(value: string) {
  const padding = "=".repeat((4 - value.length % 4) % 4);
  const base64 = (value + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = window.atob(base64);
  return Uint8Array.from(raw, (char) => char.charCodeAt(0));
}

export default function PushNotifications() {
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [enabled, setEnabled] = useState(false);
  const [permission, setPermission] = useState("default");
  const [localReady, setLocalReady] = useState(false);

  async function inspect() {
    if (typeof Notification !== "undefined") setPermission(Notification.permission);
    if (!("serviceWorker" in navigator) || !("PushManager" in window)) return;
    try {
      const registration = await navigator.serviceWorker.getRegistration("/");
      const subscription = await registration?.pushManager.getSubscription();
      setEnabled(Boolean(subscription));
      setLocalReady(Boolean(registration));
    } catch {
      setEnabled(false);
      setLocalReady(false);
    }
  }

  async function openSettings() {
    setOpen(true);
    setStatus("");
    await inspect();
  }

  async function enable() {
    setBusy(true);
    setStatus("");
    try {
      if (!("Notification" in window) || !("serviceWorker" in navigator)) {
        throw new Error("Kifaa/browser hii haitumii notifications. Fungua NEXUS kupitia Chrome kwenye Android.");
      }
      const resultPermission = await Notification.requestPermission();
      setPermission(resultPermission);
      if (resultPermission !== "granted") {
        throw new Error(resultPermission === "denied"
          ? "Notifications zimezuiwa. Nenda Android Settings → Apps → Chrome/NEXUS → Notifications na uruhusu."
          : "Hujaruhusu notifications. Jaribu tena na uchague Allow.");
      }

      const registration = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
      await navigator.serviceWorker.ready;
      setLocalReady(true);

      // Confirm that Android/browser can display a notification before configuring remote push.
      await registration.showNotification("NEXUS alerts", {
        body: "Arifa za NEXUS zimewashwa kwenye simu hii.",
        icon: "/icons/campus-icon.svg",
        badge: "/icons/campus-icon.svg",
        tag: "nexus-local-test",
        data: { url: "/" }
      });

      const keyResponse = await fetch("/api/push/vapid-public-key", { cache: "no-store" });
      const keyResult = await keyResponse.json().catch(() => ({}));
      const key = keyResult.publicKey as string | undefined;
      if (!keyResponse.ok || !key) {
        setEnabled(false);
        setStatus("Notification ya majaribio imeonekana. Ruhusa ya simu iko sawa, lakini server bado haijasanidiwa kwa push za mbali. Alerts app ikiwa imefungwa hazitafika mpaka VAPID keys ziwekwe.");
        return;
      }

      let subscription = await registration.pushManager.getSubscription();
      if (!subscription) {
        subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: base64ToBytes(key) as BufferSource
        });
      }
      const response = await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(subscription.toJSON())
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "Imeshindikana kuhifadhi simu hii.");
      setEnabled(true);
      setStatus(result.pushSent > 0
        ? "Simu imeunganishwa. Push ya majaribio imetumwa."
        : "Usajili umehifadhiwa. Push imeunganishwa, lakini jaribio halikuripotiwa kufika; hakiki VAPID na ruhusa za simu.");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Kuna hitilafu. Jaribu tena.");
    } finally {
      setBusy(false);
      await inspect();
    }
  }

  async function disable() {
    setBusy(true);
    setStatus("");
    try {
      const registration = await navigator.serviceWorker.getRegistration("/");
      const subscription = await registration?.pushManager.getSubscription();
      if (subscription) {
        const response = await fetch("/api/push/subscribe", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ endpoint: subscription.endpoint })
        });
        const result = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(result.error || "Server imeshindwa kuondoa usajili wa push.");
        const removed = await subscription.unsubscribe();
        if (!removed) throw new Error("Usajili wa simu haukuweza kuzimwa. Jaribu tena.");
      }
      setEnabled(false);
      setStatus("Push alerts zimezimwa kwenye simu hii.");
    } catch {
      setStatus("Imeshindikana kuzima alerts. Jaribu tena.");
    } finally {
      setBusy(false);
    }
  }

  return <>
    <button type="button" className="icon-btn notification-settings-trigger" onClick={openSettings} aria-label="Mipangilio ya arifa za simu" title="Mipangilio ya arifa za simu"><Smartphone size={18}/></button>
    {open && <div className="modal-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) setOpen(false); }}>
      <section className="modal-card notification-settings" role="dialog" aria-modal="true" aria-labelledby="notification-title">
        <div className="modal-heading"><div><span className="eyebrow">DEVICE PREFERENCES</span><h2 id="notification-title">Mipangilio ya arifa za simu</h2></div><button type="button" className="icon-btn" onClick={() => setOpen(false)} aria-label="Close"><X size={19}/></button></div>
        <div className="notification-device"><span className="notification-device-icon"><Smartphone size={22}/></span><div><b>This phone</b><small>{typeof window !== "undefined" ? window.navigator.userAgent.includes("Android") ? "Android device" : "Current browser" : "Current device"}</small></div><span className={enabled ? "notification-state on" : "notification-state"}>{enabled ? "PUSH CONNECTED" : localReady ? "DEVICE READY" : "NOT CONNECTED"}</span></div>
        <div className="notification-info"><ShieldCheck size={17}/><span>Ruhusu NEXUS kutuma vikumbusho vya vipindi, matangazo na taarifa muhimu kwenye simu hii.</span></div>
        <div className="notification-permission"><span>Ruhusa ya simu</span><b>{permission === "granted" ? "Imekubaliwa" : permission === "denied" ? "Imefungwa kwenye mipangilio" : "Bado haijaombwa"}</b></div>
        {status && <p className={status.includes("imeunganishwa") || status.includes("imeonekana") || status.includes("zimezimwa") ? "success-message" : "form-error"} role="status">{status}</p>}
        {permission === "denied" && <p className="notification-info"><AlertTriangle size={17}/> Fungua mipangilio ya Android na uruhusu notifications kwa Chrome/NEXUS.</p>}
        {enabled ? <button type="button" className="primary-btn notification-disable" onClick={disable} disabled={busy}><BellOff size={15}/>{busy ? "Inabadilisha..." : "Zima push alerts kwenye simu hii"}</button> : <button type="button" className="primary-btn" onClick={enable} disabled={busy}><BellRing size={15}/>{busy ? "Inasanidi..." : "Washa na jaribu notifications"}</button>}
        <small className="notification-footnote">Arifa ya majaribio hujaribu simu yako moja kwa moja. Ili kupokea taarifa mpya app ikiwa imefungwa, NEXUS inahitaji push server (VAPID) kusanidiwa na subscription kuunganishwa.</small>
      </section>
    </div>}
  </>;
}
