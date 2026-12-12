"use client";

import { GitHubCalendar } from "react-github-calendar";
import { Suspense, useSyncExternalStore } from "react";
import { THEME_CHANGE_EVENT, THEME_STORAGE_KEY } from "@/config/theme";
import type { ThemeMode } from "@/lib/types";

interface GithubActivityProps {
  username: string;
  defaultTheme: ThemeMode;
  headingId: string;
}

function subscribeTheme(callback: () => void): () => void {
  const onStorage = (event: StorageEvent) => {
    if (event.key === THEME_STORAGE_KEY) callback();
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener(THEME_CHANGE_EVENT, callback);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(THEME_CHANGE_EVENT, callback);
  };
}

function readTheme(defaultTheme: ThemeMode): ThemeMode {
  try {
    const stored = localStorage.getItem(THEME_STORAGE_KEY);
    if (stored === "dark" || stored === "light") return stored;
  } catch {
    // Ignore storage errors and use the document/default theme.
  }

  const attr = document.documentElement.getAttribute("data-theme");
  return attr === "dark" || attr === "light" ? attr : defaultTheme;
}

export function GithubActivity({ username, defaultTheme, headingId }: GithubActivityProps) {
  const cleanUsername = username.trim();
  const colorScheme = useSyncExternalStore(
    subscribeTheme,
    () => readTheme(defaultTheme),
    () => defaultTheme
  );

  if (!cleanUsername) return null;

  return (
    <section
      aria-labelledby={headingId}
      className="mt-4 min-w-0 border-t border-[var(--divider)] pt-4"
    >
      <h2
        id={headingId}
        className="mb-2 font-heading text-sm font-bold tracking-tight text-[var(--text)]"
      >
        GitHub Activity
      </h2>
      <div className="min-w-0 overflow-x-auto border border-[var(--divider)] bg-[var(--bg-subtle)] p-2">
        <Suspense
          fallback={
            <div
              aria-hidden="true"
              className="h-[72px] min-w-[520px] animate-pulse bg-[var(--divider)]/30"
            />
          }
        >
          <GitHubCalendar
            username={cleanUsername}
            blockSize={4}
            blockMargin={1}
            fontSize={10}
            colorScheme={colorScheme}
          />
        </Suspense>
      </div>
    </section>
  );
}
