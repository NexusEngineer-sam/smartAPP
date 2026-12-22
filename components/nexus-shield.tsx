"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, Cloud, CloudLightning, CloudRain, Compass, Flame, LocateFixed, MapPin, RefreshCw, ShieldAlert, Siren, ThermometerSun, Wind, Waves } from "lucide-react";

type Weather = {
  temperature: number; apparent: number; humidity: number; wind: number;
  precipitation: number; code: number; isDay: number; time: string;
  dailyMax: number; dailyMin: number; rainChance: number;
};
type Place = { latitude: number; longitude: number; accuracy?: number };

const weatherLabel = (code: number) => {
  if (code === 0) return "Clear sky";
  if ([1, 2].includes(code)) return "Partly cloudy";
  if (code === 3) return "Overcast";
  if ([45, 48].includes(code)) return "Fog";
  if ([51, 53, 55, 56, 57].includes(code)) return "Drizzle";
  if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return "Rain / showers";
  if ([71, 73, 75, 77, 85, 86].includes(code)) return "Snow / ice";
  if ([95, 96, 99].includes(code)) return "Thunderstorm";
  return "Conditions changing";
};
const weatherIcon = (code: number) => [95, 96, 99].includes(code) ? CloudLightning : [51,53,55,56,57,61,63,65,66,67,80,81,82].includes(code) ? CloudRain : Cloud;
const riskFor = (w: Weather) => {
  if ([95, 96, 99].includes(w.code) || w.wind >= 60 || w.rainChance >= 85 || w.precipitation >= 15) return { level: "high", title: "High weather risk", detail: "Thunderstorms, strong winds or heavy rainfall may affect outdoor activities." };
  if ([65, 67, 82].includes(w.code) || w.wind >= 40 || w.rainChance >= 65 || w.temperature >= 37) return { level: "watch", title: "Weather watch", detail: "Conditions may become uncomfortable or disruptive. Plan travel carefully." };
  return { level: "low", title: "No severe weather signal", detail: "Current forecast shows no major weather risk indicator. Stay aware of local updates." };
};

export default function NexusShield() {
  const [place, setPlace] = useState<Place | null>(null);
  const [weather, setWeather] = useState<Weather | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [locationState, setLocationState] = useState("Location permission is needed for local weather.");
  const [reportType, setReportType] = useState("Flooding");
  const [reportDetails, setReportDetails] = useState("");
  const [reportMessage, setReportMessage] = useState("");
  const [reportBusy, setReportBusy] = useState(false);

  const loadWeather = useCallback(async (coords: Place) => {
    setBusy(true); setError("");
    try {
      const url = new URL("https://api.open-meteo.com/v1/forecast");
      url.search = new URLSearchParams({
        latitude: String(coords.latitude), longitude: String(coords.longitude),
        current: "temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m,is_day",
        daily: "temperature_2m_max,temperature_2m_min,precipitation_probability_max",
        timezone: "auto", forecast_days: "1"
      }).toString();
      const response = await fetch(url.toString(), { cache: "no-store" });
      if (!response.ok) throw new Error("Weather service is temporarily unavailable.");
      const data = await response.json();
      setWeather({
        temperature: data.current.temperature_2m, apparent: data.current.apparent_temperature,
        humidity: data.current.relative_humidity_2m, wind: data.current.wind_speed_10m,
        precipitation: data.current.precipitation, code: data.current.weather_code,
        isDay: data.current.is_day, time: data.current.time,
        dailyMax: data.daily.temperature_2m_max[0], dailyMin: data.daily.temperature_2m_min[0],
        rainChance: data.daily.precipitation_probability_max[0]
      });
    } catch (e) { setError(e instanceof Error ? e.message : "Could not load weather."); }
    finally { setBusy(false); }
  }, []);

  const loadRegisteredCampus = useCallback(async () => {
    try {
      const profileResponse = await fetch("/api/shield/location", { cache: "no-store" });
      if (!profileResponse.ok) throw new Error("Could not read your registered campus.");
      const profile = await profileResponse.json();
      const university = typeof profile.university === "string" ? profile.university.trim() : "";
      if (!university) {
        setLocationState("GPS haipatikani na chuo cha usajili hakijawekwa kwenye profile.");
        setError("Weka jina la chuo kwenye Student Profile ili kutumia eneo la usajili.");
        return;
      }
      setLocationState(`Inatafuta eneo la chuo chako: ${university}…`);
      const geoUrl = new URL("https://geocoding-api.open-meteo.com/v1/search");
      geoUrl.search = new URLSearchParams({ name: university, count: "5", language: "en", format: "json" }).toString();
      const geoResponse = await fetch(geoUrl.toString(), { cache: "no-store" });
      if (!geoResponse.ok) throw new Error("Campus location lookup is unavailable.");
      const geo = await geoResponse.json();
      const results = Array.isArray(geo.results) ? geo.results : [];
      if (!results.length) throw new Error("Chuo hakikupatikana kwenye ramani. Ruhusu GPS au tumia eneo la sasa.");
      const match = results.find((item: any) => /Tanzania/i.test(item.country || "")) || results[0];
      const coords = { latitude: Number(match.latitude), longitude: Number(match.longitude) };
      if (!Number.isFinite(coords.latitude) || !Number.isFinite(coords.longitude)) throw new Error("Registered campus coordinates are invalid.");
      setPlace(coords);
      setLocationState(`Eneo la usajili: ${match.name || university}${match.admin1 ? ", " + match.admin1 : ""}`);
      await loadWeather(coords);
    } catch (e) {
      setLocationState("Eneo la GPS na eneo la usajili halikupatikana.");
      setError(e instanceof Error ? e.message : "Could not locate registered campus.");
    }
  }, [loadWeather]);

  const detectLocation = useCallback(() => {
    setError("");
    // Load the student's registered campus immediately so the weather panel
    // does not remain empty while Android/WebView waits for GPS permission.
    // If precise GPS succeeds, it replaces the campus forecast automatically.
    void loadRegisteredCampus();

    if (!navigator.geolocation) return;
    setLocationState("Inapakia hali ya hewa ya chuo; inajaribu kuthibitisha GPS yako…");
    navigator.geolocation.getCurrentPosition(
      position => {
        const coords = { latitude: position.coords.latitude, longitude: position.coords.longitude, accuracy: position.coords.accuracy };
        setPlace(coords); setLocationState("Eneo lako la sasa (GPS ya kifaa)");
        void loadWeather(coords);
      },
      () => {
        // Registered-campus weather remains available when device location is denied/unavailable.
        setLocationState(current => current.startsWith("Eneo la usajili:") ? current : "GPS haipatikani — tunatumia eneo la chuo chako.");
      },
      { enableHighAccuracy: false, timeout: 18000, maximumAge: 900000 }
    );
  }, [loadWeather, loadRegisteredCampus]);

  useEffect(() => { detectLocation(); }, [detectLocation]);

  const shareEmergency = () => {
    // Call Web Share immediately inside the tap handler. Awaiting GPS first
    // consumes Android's transient user activation and causes share() to fail.
    const coords = place;
    const locationText = coords
      ? `My location: https://maps.google.com/?q=${coords.latitude},${coords.longitude}`
      : "My live location is unavailable. Please contact me and open NEXUS Shield to refresh it.";
    const message = `NEXUS EMERGENCY SOS — I need help. ${locationText}`;

    if (typeof navigator.share === "function") {
      void navigator.share({ title: "NEXUS Emergency SOS", text: message }).catch(error => {
        // AbortError means the user deliberately closed the share sheet.
        if (error instanceof Error && error.name === "AbortError") return;
        setReportMessage("Unable to open the phone share menu. Try again or use SMS.");
      });
      return;
    }

    // Do not silently copy an emergency alert: open the phone's SMS composer.
    window.location.href = `sms:?body=${encodeURIComponent(message)}`;
  };

  const submitReport = async () => {
    if (!reportDetails.trim() || reportDetails.trim().length < 8) {
      setReportMessage("Eleza tukio kwa angalau herufi 8 kabla ya kutuma taarifa.");
      return;
    }
    setReportBusy(true); setReportMessage("");
    try {
      let coords = place;
      if (!coords && navigator.geolocation) coords = await new Promise<Place | null>(resolve => navigator.geolocation.getCurrentPosition(
        p => resolve({ latitude: p.coords.latitude, longitude: p.coords.longitude }),
        () => resolve(null), { timeout: 8000, maximumAge: 300000 }
      ));
      const response = await fetch("/api/shield/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: reportType,
          details: reportDetails.trim(),
          latitude: coords?.latitude ?? null,
          longitude: coords?.longitude ?? null,
        }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "Taarifa haikuweza kuhifadhiwa.");
      setReportDetails("");
      setReportMessage("Taarifa imehifadhiwa kwenye NEXUS Shield. Bado haijathibitishwa; itahitaji ukaguzi wa wahusika wa usalama.");
    } catch (e) {
      setReportMessage(e instanceof Error ? e.message : "Imeshindikana kuhifadhi taarifa. Jaribu tena.");
    } finally { setReportBusy(false); }
  };

  const risk = weather ? riskFor(weather) : null;
  const WeatherIcon = weather ? weatherIcon(weather.code) : Cloud;
  return <div className="nexus-shield">
    <section className="shield-hero">
      <div className="shield-hero-copy">
        <span className="shield-kicker"><ShieldAlert size={14}/> NEXUS SAFETY NETWORK</span>
        <h2>Stay aware.<br/><em>Stay protected.</em></h2>
        <p>Weather awareness, community hazard reporting and emergency support in one place.</p>
        <div className="shield-hero-status"><i/> ENVIRONMENT MONITORING</div>
      </div>
      <div className="shield-hero-art"><div className="shield-orbit orbit-one"/><div className="shield-orbit orbit-two"/><ShieldAlert size={76}/><span className="shield-orbit-dot"/></div>
    </section>

    <section className="shield-weather-panel">
      <div className="shield-section-heading"><div><span className="eyebrow">LOCAL CONDITIONS</span><h3>Weather monitoring</h3></div><button className="shield-icon-button" type="button" onClick={detectLocation} disabled={busy}><RefreshCw size={16}/></button></div>
      <div className="shield-location-line"><MapPin size={14}/><span>{locationState}</span>{place&&<a href={`https://www.openstreetmap.org/?mlat=${place.latitude}&mlon=${place.longitude}#map=13/${place.latitude}/${place.longitude}`} target="_blank" rel="noreferrer">View map</a>}</div>
      {busy&&!weather?<div className="shield-loading"><span className="shield-spinner"/>Loading local weather…</div>:weather?<>
        <div className="shield-weather-main"><div><WeatherIcon size={38}/><b>{Math.round(weather.temperature)}°C</b><span>{weatherLabel(weather.code)}</span></div><div className="shield-weather-range"><b>{Math.round(weather.dailyMax)}°</b><span>High</span><b>{Math.round(weather.dailyMin)}°</b><span>Low</span></div></div>
        <div className="shield-weather-metrics">
          <div><ThermometerSun/><span>Feels like</span><b>{Math.round(weather.apparent)}°C</b></div>
          <div><Wind/><span>Wind</span><b>{Math.round(weather.wind)} km/h</b></div>
          <div><CloudRain/><span>Rain chance</span><b>{weather.rainChance}%</b></div>
          <div><Cloud/><span>Humidity</span><b>{weather.humidity}%</b></div>
        </div>
        {risk&&<div className={`shield-risk-banner ${risk.level}`}><span className="shield-risk-icon"><AlertTriangle size={18}/></span><div><b>{risk.title}</b><p>{risk.detail}</p><small>Forecast-based indicator · Updated {new Date(weather.time).toLocaleTimeString([], {hour:"2-digit",minute:"2-digit"})}</small></div></div>}
      </>:<div className="shield-empty"><Cloud size={25}/><b>Local weather not available</b><span>{error||"Allow location access to check conditions near you."}</span><button type="button" onClick={detectLocation}>Detect my location</button></div>}
      <p className="shield-source-note">Weather data: Open-Meteo. Forecast indicators are not official disaster warnings.</p>
    </section>

    <section className="shield-emergency-grid">
      <article className="shield-emergency-card"><div className="shield-card-icon red"><Siren size={21}/></div><span className="eyebrow">NEED HELP NOW?</span><h3>Emergency SOS</h3><p>Prepare a message with your current map location and share it using your phone's share options.</p><button type="button" onClick={shareEmergency}><Siren size={16}/> Share emergency SOS</button></article>
      <article className="shield-emergency-card"><div className="shield-card-icon amber"><AlertTriangle size={21}/></div><span className="eyebrow">COMMUNITY WATCH</span><h3>Report a hazard</h3><p>Share a report about flooding, fire, accidents or another safety concern.</p><div className="shield-report-form"><select value={reportType} onChange={e=>setReportType(e.target.value)} aria-label="Hazard type">{["Flooding","Fire","Road accident","Severe weather","Unsafe area","Infrastructure danger","Other"].map(x=><option key={x}>{x}</option>)}</select><textarea value={reportDetails} onChange={e=>setReportDetails(e.target.value)} placeholder="Describe what happened and any useful details…" rows={3}/><button type="button" disabled={reportBusy} onClick={submitReport}>{reportBusy?"Preparing…":"Share safety report"}</button>{reportMessage&&<small role="status">{reportMessage}</small>}</div></article>
    </section>
    <section className="shield-guidance"><div className="shield-section-heading"><div><span className="eyebrow">BE PREPARED</span><h3>Safety essentials</h3></div><Compass size={20}/></div><div className="shield-guidance-grid">
      <div><CloudLightning/><b>Severe weather</b><span>Move indoors during lightning and avoid exposed areas.</span></div>
      <div><Waves/><b>Flooding</b><span>Keep away from moving floodwater and report blocked drainage.</span></div>
      <div><Flame/><b>Fire</b><span>Leave the area, avoid smoke and alert emergency responders.</span></div>
      <div><LocateFixed/><b>Share your location</b><span>Include a clear location when asking trusted people for help.</span></div>
    </div></section>
    <p className="shield-disclaimer"><CheckCircle2 size={14}/> Community reports are unverified until confirmed. For immediate danger, contact local emergency services or campus security directly.</p>
  </div>;
}
