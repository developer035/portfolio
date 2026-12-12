"use client";

import { AnimatePresence, m, useReducedMotion } from "framer-motion";
import { Code2, Globe, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { GithubActivity } from "@/components/layout/GithubActivity";
import { SidebarSlot } from "@/components/layout/SidebarSlot";
import { SocialLinksNav } from "@/components/layout/SocialLinksNav";
import { TechStackSection } from "@/components/layout/TechStackSection";
import { ThemeToggle } from "@/components/layout/ThemeToggle";
import type { SiteConfig, StackCategory } from "@/lib/types";

type DrawerPanel = "skills" | "socials";

interface MobileTopBarAndDrawerProps {
  config: SiteConfig;
  stack: StackCategory[];
}

export function MobileTopBarAndDrawer({ config, stack }: MobileTopBarAndDrawerProps) {
  const [openPanel, setOpenPanel] = useState<DrawerPanel | null>(null);
  const [panel, setPanel] = useState<DrawerPanel>("skills");
  const skillsTriggerRef = useRef<HTMLButtonElement>(null);
  const socialsTriggerRef = useRef<HTMLButtonElement>(null);
  const prefersReduced = useReducedMotion();

  const closeDrawer = useCallback(() => {
    const trigger = panel === "skills" ? skillsTriggerRef.current : socialsTriggerRef.current;
    setOpenPanel(null);
    window.setTimeout(() => trigger?.focus(), 0);
  }, [panel]);

  const openDrawer = (nextPanel: DrawerPanel) => {
    setPanel(nextPanel);
    setOpenPanel(nextPanel);
  };

  useEffect(() => {
    if (!openPanel) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeDrawer();
    };
    document.addEventListener("keydown", onKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [closeDrawer, openPanel]);

  useEffect(() => {
    const media = window.matchMedia("(min-width: 1024px)");
    const onChange = (event: MediaQueryListEvent) => {
      if (event.matches) setOpenPanel(null);
    };
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, []);

  const panelLabel = panel === "skills" ? "Skills drawer" : "Social links drawer";
  const duration = prefersReduced ? 0 : 0.22;

  return (
    <div className="lg:hidden">
      <div className="sticky top-0 z-40 flex h-[46px] items-stretch justify-between border-b border-[var(--divider)] bg-[var(--bg)]">
        <div className="flex items-stretch">
          <TopBarTrigger
            ref={skillsTriggerRef}
            panel="skills"
            openPanel={openPanel}
            onClick={() => (openPanel === "skills" ? closeDrawer() : openDrawer("skills"))}
          />
          <TopBarTrigger
            ref={socialsTriggerRef}
            panel="socials"
            openPanel={openPanel}
            onClick={() => (openPanel === "socials" ? closeDrawer() : openDrawer("socials"))}
          />
        </div>
        <div className="flex items-center px-2">
          <ThemeToggle defaultTheme={config.appearance.defaultTheme} />
        </div>
      </div>

      <AnimatePresence>
        {openPanel ? (
          <>
            <m.button
              type="button"
              aria-label="Close navigation drawer"
              className="fixed inset-0 z-40 cursor-default border-0 bg-black/40 dark:bg-black/70"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration }}
              onClick={closeDrawer}
            />
            <m.aside
              role="dialog"
              aria-modal="true"
              aria-label={panelLabel}
              className="fixed inset-y-0 left-0 z-50 flex w-[min(86vw,340px)] flex-col border-r border-[var(--divider)] bg-[var(--bg)]"
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ duration, ease: "easeOut" }}
            >
              <div className="flex h-[58px] shrink-0 items-center justify-between border-b border-[var(--divider)] px-4">
                <div className="flex items-center" role="tablist" aria-label="Drawer sections">
                  <DrawerTab active={panel === "skills"} onClick={() => setPanel("skills")}>
                    <Code2 className="h-4 w-4" aria-hidden="true" />
                    Skills
                  </DrawerTab>
                  <DrawerTab active={panel === "socials"} onClick={() => setPanel("socials")}>
                    <Globe className="h-4 w-4" aria-hidden="true" />
                    Socials
                  </DrawerTab>
                </div>
                <button
                  type="button"
                  onClick={closeDrawer}
                  aria-label="Close navigation drawer"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-none border border-[var(--divider)] bg-[var(--chip)] text-[var(--text)] transition-colors hover:bg-[var(--hover)]"
                >
                  <X className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>

              <div className="overflow-y-auto px-4 py-5">
                {panel === "skills" ? (
                  <TechStackSection stack={stack} headingId="mobile-tech-stack-heading" />
                ) : (
                  <>
                    <SocialLinksNav
                      socialLinks={config.socialLinks}
                      hideUnconfigured={config.appearance.hideUnconfigured}
                    />
                    <GithubActivity
                      username={config.integrations.githubUsername}
                      defaultTheme={config.appearance.defaultTheme}
                      headingId="mobile-github-activity-heading"
                    />
                    <SidebarSlot slot={config.slot} />
                  </>
                )}
              </div>
            </m.aside>
          </>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

interface TopBarTriggerProps {
  panel: DrawerPanel;
  openPanel: DrawerPanel | null;
  onClick: () => void;
  ref: React.RefObject<HTMLButtonElement | null>;
}

const TopBarTrigger = ({ panel, openPanel, onClick, ref }: TopBarTriggerProps) => {
  const isSkills = panel === "skills";
  const Icon = isSkills ? Code2 : Globe;
  const isOpen = openPanel === panel;

  return (
    <button
      ref={ref}
      type="button"
      aria-expanded={isOpen}
      onClick={onClick}
      className={`relative inline-flex items-center gap-1.5 px-3 font-heading text-xs font-semibold text-[var(--text)] transition-colors hover:bg-[var(--hover)] ${isOpen ? "bg-[var(--hover)]" : ""}`}
    >
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      {isSkills ? "Skills" : "Socials"}
      {isOpen ? (
        <span
          aria-hidden="true"
          className="absolute right-0 bottom-0 left-0 h-[2px] bg-[var(--accent)]"
        />
      ) : null}
    </button>
  );
};

interface DrawerTabProps {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}

function DrawerTab({ active, onClick, children }: DrawerTabProps) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 border-b-2 px-3 py-2 font-heading text-xs font-semibold transition-colors hover:bg-[var(--hover)] ${active ? "border-[var(--accent)] text-[var(--text)]" : "border-transparent text-[var(--text-muted)]"}`}
    >
      {children}
    </button>
  );
}
