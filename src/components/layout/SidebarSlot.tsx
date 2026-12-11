import Image from "next/image";
import type { SlotConfig } from "@/lib/types";

interface SidebarSlotProps {
  slot: SlotConfig;
}

/**
 * Reserved bottom-left region for future media/video.
 * Renders pure empty reserved space (no border, no background, zero JS) when type === "none".
 */
export function SidebarSlot({ slot }: SidebarSlotProps) {
  if (slot.type === "none" || !slot.src) {
    return (
      <div
        aria-hidden="true"
        data-testid="sidebar-slot"
        data-slot-type="none"
        className="mt-auto min-h-[160px] w-full shrink-0 lg:min-h-[200px]"
      />
    );
  }

  return (
    <div
      data-testid="sidebar-slot"
      data-slot-type={slot.type}
      className="mt-auto min-h-[200px] w-full shrink-0 pt-4"
    >
      {slot.title ? (
        <p className="mb-2 font-heading text-xs font-medium text-[var(--text-muted)]">
          {slot.title}
        </p>
      ) : null}

      {slot.type === "image" ? (
        <div className="relative aspect-video w-full overflow-hidden rounded-none">
          <Image
            src={slot.src}
            alt={slot.title || "Featured media"}
            fill
            sizes="250px"
            loading="lazy"
            className="object-cover"
          />
        </div>
      ) : null}

      {slot.type === "video" ? (
        <video
          src={slot.src}
          title={slot.title || "Featured video"}
          controls
          muted
          playsInline
          preload="none"
          className="aspect-video w-full rounded-none object-cover"
        />
      ) : null}

      {slot.type === "embed" ? (
        <iframe
          src={slot.src}
          title={slot.title || "Embedded media"}
          loading="lazy"
          sandbox="allow-scripts allow-same-origin allow-presentation"
          className="aspect-video w-full rounded-none border-0"
        />
      ) : null}
    </div>
  );
}
