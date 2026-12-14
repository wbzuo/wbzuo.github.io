import { useEffect, useState } from "react";

const storageKey = "anleeno-color-mode";
const systemTheme = window.matchMedia("(prefers-color-scheme: dark)");

function readPreference() {
  try {
    const value = localStorage.getItem(storageKey);
    if (value === "dark" || value === "light") return value;
  } catch { /* The toggle also works when storage is unavailable. */ }
  return null;
}

export default function useColorMode() {
  const [preference, setPreference] = useState(readPreference);
  const [systemDark, setSystemDark] = useState(() => systemTheme.matches);
  const mode = preference ?? (systemDark ? "dark" : "light");

  useEffect(() => {
    const onSystemChange = event => setSystemDark(event.matches);
    const onStorage = event => {
      if (event.key === null || event.key === storageKey) setPreference(readPreference());
    };
    systemTheme.addEventListener("change", onSystemChange);
    window.addEventListener("storage", onStorage);
    return () => {
      systemTheme.removeEventListener("change", onSystemChange);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = mode;
    document.documentElement.style.colorScheme = mode;
  }, [mode]);

  function toggleMode() {
    const next = mode === "dark" ? "light" : "dark";
    setPreference(next);
    try {
      localStorage.setItem(storageKey, next);
    } catch { /* Keep the in-memory preference for this visit. */ }
  }

  return [mode, toggleMode];
}
