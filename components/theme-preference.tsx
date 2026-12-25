"use client";

import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";

type Theme = "light" | "dark";
function applyTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  try { localStorage.setItem("nexus-theme", theme); } catch {}
}

export function ThemeInitializer() {
  useEffect(() => {
    let saved: Theme = "light";
    try {
      const value = localStorage.getItem("nexus-theme");
      if (value === "dark" || value === "light") saved = value;
    } catch {}
    applyTheme(saved);
  }, []);
  return null;
}

export default function ThemePreference() {
  const [theme, setTheme] = useState<Theme>("light");
  useEffect(() => {
    let saved: Theme = "light";
    try {
      const value = localStorage.getItem("nexus-theme");
      if (value === "dark" || value === "light") saved = value;
    } catch {}
    setTheme(saved);
  }, []);
  function toggle() {
    const next: Theme = theme === "dark" ? "light" : "dark";
    setTheme(next);
    applyTheme(next);
  }
  return (
    <section className="account-panel theme-preference">
      <div className="account-panel-title">
        <div><h2>Muonekano wa NEXUS</h2><p>Chagua mwonekano unaokufaa. Mpangilio huu unatumika kwenye kifaa hiki.</p></div>
        {theme === "dark" ? <Moon size={21}/> : <Sun size={21}/>}
      </div>
      <div className="theme-choice-row">
        <span className="theme-current">{theme === "dark" ? "Dark Mode imewashwa" : "Light Mode imewashwa"}</span>
        <button type="button" className="account-save theme-toggle" onClick={toggle}>
          {theme === "dark" ? <Sun size={16}/> : <Moon size={16}/>}
          {theme === "dark" ? "Tumia Light Mode" : "Tumia Dark Mode"}
        </button>
      </div>
    </section>
  );
}
