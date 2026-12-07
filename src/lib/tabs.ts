"use client";

import { useSyncExternalStore } from "react";
import type { FeedTabId } from "@/lib/types";

export const FEED_TABS: readonly { id: FeedTabId; label: string }[] = [
  { id: "featured", label: "Featured" },
  { id: "projects", label: "Projects" },
  { id: "experience", label: "Experience" },
  { id: "achievements", label: "Achievements" },
];

const VALID_TAB_IDS = new Set<string>(FEED_TABS.map((t) => t.id));
const TAB_EVENT = "portfolio-tab-change";

function readHashTab(): FeedTabId {
  if (typeof window === "undefined") return "featured";
  const raw = window.location.hash.replace(/^#/, "").toLowerCase();
  if (VALID_TAB_IDS.has(raw)) {
    return raw as FeedTabId;
  }
  return "featured";
}

function subscribeTab(callback: () => void): () => void {
  window.addEventListener("hashchange", callback);
  window.addEventListener(TAB_EVENT, callback);
  return () => {
    window.removeEventListener("hashchange", callback);
    window.removeEventListener(TAB_EVENT, callback);
  };
}

export function setActiveTab(tab: FeedTabId, options?: { scrollToTabs?: boolean }): void {
  if (typeof window === "undefined") return;
  const nextHash = `#${tab}`;
  if (window.location.hash !== nextHash) {
    window.history.replaceState(null, "", nextHash);
  }
  window.dispatchEvent(new Event(TAB_EVENT));

  if (options?.scrollToTabs) {
    const el = document.getElementById("feed-tabs");
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }
}

export function useActiveTab(): FeedTabId {
  return useSyncExternalStore(subscribeTab, readHashTab, () => "featured");
}
