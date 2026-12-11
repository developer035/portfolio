"use client";

import { Moon, Sun } from "lucide-react";
import { useLayoutEffect, useSyncExternalStore } from "react";
import { THEME_CHANGE_EVENT, THEME_STORAGE_KEY } from "@/config/theme";
import type { ThemeMode } from "@/lib/types";

function subscribeTheme(callback: () => void): () => void {
  const onStorage = (event: StorageEvent) => {
    if (event.key === THEME_STORAGE_KEY) {
      callback();
    }
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener(THEME_CHANGE_EVENT, callback);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(THEME_CHANGE_EVENT, callback);
  };
}

function readStoredTheme(fallback: ThemeMode): ThemeMode {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === "dark" || saved === "light") {
      return saved;
    }
  } catch {
    // Ignore storage errors
  }
  const attr = document.documentElement.getAttribute("data-theme");
  if (attr === "dark" || attr === "light") {
    return attr;
  }
  return fallback;
}

interface ThemeToggleProps {
  defaultTheme: ThemeMode;
}

export function ThemeToggle({ defaultTheme }: ThemeToggleProps) {
  const theme = useSyncExternalStore(
    subscribeTheme,
    () => readStoredTheme(defaultTheme),
    () => defaultTheme
  );

  // Re-apply after React Strict Mode clears attributes on dev remount
  useLayoutEffect(() => {
    const current = readStoredTheme(defaultTheme);
    document.documentElement.setAttribute("data-theme", current);
    document.documentElement.style.colorScheme = current;
  }, [defaultTheme, theme]);

  function handleToggle() {
    const next: ThemeMode = theme === "dark" ? "light" : "dark";
    try {
      localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // Ignore storage errors
    }
    document.documentElement.setAttribute("data-theme", next);
    document.documentElement.style.colorScheme = next;
    window.dispatchEvent(new Event(THEME_CHANGE_EVENT));
  }

  const isLight = theme === "light";

  return (
    <button
      type="button"
      onClick={handleToggle}
      aria-pressed={isLight}
      aria-label={isLight ? "Switch to dark theme" : "Switch to light theme"}
      title={isLight ? "Switch to dark theme" : "Switch to light theme"}
      className="inline-flex h-[54px] w-[54px] cursor-pointer items-center justify-center rounded-none bg-[var(--chip)] text-[var(--text)] transition-colors duration-150 hover:bg-[var(--hover)]"
    >
      {isLight ? (
        <Moon className="h-[21px] w-[21px] shrink-0" aria-hidden="true" />
      ) : (
        <Sun className="h-[21px] w-[21px] shrink-0" aria-hidden="true" />
      )}
    </button>
  );
}
