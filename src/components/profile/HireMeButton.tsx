"use client";

import { useContactDialog } from "@/components/contact/ContactProvider";
import { useProfileHireVisible } from "@/components/layout/StickyHeader";
import { Button } from "@/components/ui/Button";

interface HireMeButtonProps {
  size?: "sm" | "md";
  subject?: string;
  label?: string;
  observeVisibility?: boolean;
  className?: string;
}

export function HireMeButton({
  size = "md",
  subject = "Hiring",
  label = "Hire Me",
  observeVisibility = false,
  className = "",
}: HireMeButtonProps) {
  const { openContact } = useContactDialog();
  const isProfileHireVisible = useProfileHireVisible();
  const hiddenInLayout = observeVisibility && !isProfileHireVisible;

  return (
    <Button
      type="button"
      variant="primary"
      size={size}
      tabIndex={hiddenInLayout ? -1 : 0}
      aria-hidden={hiddenInLayout || undefined}
      onClick={(event) => {
        if (hiddenInLayout) return;
        openContact({ subject, trigger: event.currentTarget });
      }}
      className={`${hiddenInLayout ? "invisible pointer-events-none" : ""} ${className}`.trim()}
    >
      {label}
    </Button>
  );
}
