"use client";

import { setActiveTab } from "@/lib/tabs";
import type { FeedTabId } from "@/lib/types";

interface ViewAllButtonProps {
  tab: FeedTabId;
  label?: string;
  ariaLabel: string;
}

export function ViewAllButton({ tab, label = "View all", ariaLabel }: ViewAllButtonProps) {
  return (
    <button
      type="button"
      aria-label={ariaLabel}
      onClick={() => setActiveTab(tab, { scrollToTabs: true })}
      className="shrink-0 cursor-pointer text-right font-heading text-xs font-medium text-[var(--link)] underline-offset-4 hover:underline"
    >
      {label}
    </button>
  );
}
