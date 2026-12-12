"use client";

import { ArrowDown, ArrowUp } from "lucide-react";
import { useReducedMotion } from "framer-motion";
import { useEffect, useState } from "react";

interface ScrollPromptProps {
  direction: "down" | "up";
}

function scrollToFeedTabs(behavior: ScrollBehavior) {
  const tabs = document.getElementById("feed-tabs");
  if (!tabs) return;

  const offset = window.matchMedia("(min-width: 1024px)").matches ? 56 : 98;
  const targetTop = Math.max(0, tabs.getBoundingClientRect().top + window.scrollY - offset);
  window.scrollTo({ top: targetTop, behavior });
}

export function ScrollPrompt({ direction }: ScrollPromptProps) {
  const prefersReduced = useReducedMotion();
  const isDown = direction === "down";
  const Icon = isDown ? ArrowDown : ArrowUp;
  const [isNearTop, setIsNearTop] = useState(true);

  useEffect(() => {
    if (!isDown) return;

    const updateVisibility = () => setIsNearTop(window.scrollY <= 240);
    updateVisibility();
    window.addEventListener("scroll", updateVisibility, { passive: true });
    return () => window.removeEventListener("scroll", updateVisibility);
  }, [isDown]);

  function handleClick() {
    const behavior: ScrollBehavior = prefersReduced ? "auto" : "smooth";
    if (isDown) {
      scrollToFeedTabs(behavior);
    } else {
      window.scrollTo({ top: 0, behavior });
    }
  }

  if (isDown && !isNearTop) return null;

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-label={isDown ? "Scroll to portfolio sections" : "Scroll back to top"}
      className={`group inline-flex items-center gap-2 rounded-full border border-white bg-white px-4 py-2.5 font-heading text-[11px] font-bold tracking-wide text-black uppercase shadow-[0_4px_18px_rgba(0,0,0,0.35)] transition-colors hover:bg-white/90 ${isDown ? "fixed bottom-5 left-1/2 z-40 -translate-x-1/2" : ""}`}
    >
      <Icon
        aria-hidden="true"
        className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-y-0.5"
      />
      <span>{isDown ? "Scroll to sections" : "Back to top"}</span>
    </button>
  );
}
