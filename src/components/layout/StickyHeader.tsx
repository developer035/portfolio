"use client";

import { m, useReducedMotion } from "framer-motion";
import { createContext, useContext, useEffect, useState } from "react";
import type { ReactNode } from "react";
import { HireMeButton } from "@/components/profile/HireMeButton";
import { FEED_TABS, useActiveTab } from "@/lib/tabs";

const StickyVisibilityContext = createContext<boolean>(true);

export function useProfileHireVisible(): boolean {
  return useContext(StickyVisibilityContext);
}

interface StickyHeaderShellProps {
  ownerName: string;
  children: ReactNode;
}

export function StickyHeaderShell({ ownerName, children }: StickyHeaderShellProps) {
  const [isProfileHireVisible, setIsProfileHireVisible] = useState(true);
  const activeTab = useActiveTab();
  const prefersReduced = useReducedMotion();

  useEffect(() => {
    const target = document.getElementById("profile-hire-me-anchor");
    if (!target) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        const scrolledPastTop = !entry.isIntersecting && entry.boundingClientRect.top < 0;
        setIsProfileHireVisible(!scrolledPastTop);
      },
      { threshold: 0 }
    );

    observer.observe(target);
    return () => observer.disconnect();
  }, []);

  const currentTabLabel = FEED_TABS.find((t) => t.id === activeTab)?.label ?? "Featured";
  const showSticky = !isProfileHireVisible;

  return (
    <StickyVisibilityContext.Provider value={isProfileHireVisible}>
      {/* Zero-height sticky layer prevents any document flow jump (CLS = 0) */}
      <div className="sticky top-[46px] z-30 h-0 overflow-visible lg:top-0">
        {showSticky ? (
          <m.header
            aria-label="Compact profile header"
            initial={prefersReduced ? false : { opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: prefersReduced ? 0 : 0.15, ease: "easeOut" }}
            className="flex h-[52px] w-full items-center justify-between gap-4 border-b border-[var(--divider)] bg-[var(--bg)] px-4 sm:px-6"
          >
            <div className="flex min-w-0 items-center gap-3">
              <span className="truncate font-heading text-sm font-bold tracking-tight text-[var(--text)]">
                {ownerName}
              </span>
              <div className="shrink-0">
                <HireMeButton size="sm" label="Hire Me" subject="Hiring" />
              </div>
            </div>

            <span className="shrink-0 font-heading text-xs font-medium text-[var(--text-muted)]">
              {currentTabLabel}
            </span>
          </m.header>
        ) : null}
      </div>

      {children}
    </StickyVisibilityContext.Provider>
  );
}
