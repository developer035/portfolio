"use client";

import { m, useReducedMotion } from "framer-motion";
import type { KeyboardEvent, ReactNode } from "react";
import { ScrollPrompt } from "@/components/layout/ScrollPrompt";
import { FEED_TABS, setActiveTab, useActiveTab } from "@/lib/tabs";
import type { FeedTabId } from "@/lib/types";

interface TabsProps {
  featuredPanel: ReactNode;
  projectsPanel: ReactNode;
  experiencePanel: ReactNode;
  achievementsPanel: ReactNode;
}

export function Tabs({
  featuredPanel,
  projectsPanel,
  experiencePanel,
  achievementsPanel,
}: TabsProps) {
  const activeTab = useActiveTab();
  const prefersReduced = useReducedMotion();

  const panels: Record<FeedTabId, ReactNode> = {
    featured: featuredPanel,
    projects: projectsPanel,
    experience: experiencePanel,
    achievements: achievementsPanel,
  };

  function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let nextIndex: number | null = null;
    if (event.key === "ArrowRight") {
      nextIndex = (index + 1) % FEED_TABS.length;
    } else if (event.key === "ArrowLeft") {
      nextIndex = (index - 1 + FEED_TABS.length) % FEED_TABS.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = FEED_TABS.length - 1;
    }

    if (nextIndex !== null) {
      event.preventDefault();
      const targetTab = FEED_TABS[nextIndex];
      setActiveTab(targetTab.id);
      document.getElementById(`tab-${targetTab.id}`)?.focus();
    }
  }

  return (
    <section
      aria-label="Portfolio feed"
      id="feed-tabs"
      className="scroll-mt-[98px] lg:scroll-mt-[56px]"
    >
      <div
        role="tablist"
        aria-label="Portfolio sections"
        className="flex border-y border-[var(--divider)]"
      >
        {FEED_TABS.map((tab, index) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              id={`tab-${tab.id}`}
              role="tab"
              type="button"
              aria-selected={isActive}
              aria-controls={`panel-${tab.id}`}
              tabIndex={isActive ? 0 : -1}
              onClick={() => setActiveTab(tab.id)}
              onKeyDown={(event) => handleKeyDown(event, index)}
              className={`relative flex-1 cursor-pointer px-3 py-3 text-center font-heading text-xs font-semibold tracking-tight transition-colors duration-150 hover:bg-[var(--hover)] sm:text-sm ${
                isActive ? "text-[var(--text)]" : "text-[var(--text-muted)]"
              }`}
            >
              <span>{tab.label}</span>
              {isActive ? (
                <span
                  aria-hidden="true"
                  className="absolute right-4 bottom-0 left-4 h-[2px] bg-[var(--accent)]"
                />
              ) : null}
            </button>
          );
        })}
      </div>

      {/* All 4 panels are server-rendered; client toggles visibility with a short fade */}
      <div>
        {FEED_TABS.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <div
              key={tab.id}
              id={`panel-${tab.id}`}
              role="tabpanel"
              aria-labelledby={`tab-${tab.id}`}
              hidden={!isActive}
            >
              <h2 className="sr-only">{tab.label}</h2>
              <m.div
                initial={false}
                animate={{ opacity: isActive ? 1 : 0 }}
                transition={{ duration: prefersReduced ? 0 : 0.15 }}
              >
                {panels[tab.id]}
                <div className="flex min-h-[36vh] items-end justify-center px-4 pb-10 pt-16 sm:px-6">
                  <ScrollPrompt direction="up" />
                </div>
              </m.div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
