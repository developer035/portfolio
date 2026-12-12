import { ArrowUpRight } from "lucide-react";
import { FormattedText } from "@/components/ui/FormattedText";
import { MaybeLink } from "@/components/ui/MaybeLink";
import { formatDateRange } from "@/lib/format";
import type { Experience } from "@/lib/types";

interface ExperienceItemProps {
  item: Experience;
  compact?: boolean;
  hideUnconfigured?: boolean;
}

export function ExperienceItem({
  item,
  compact = false,
  hideUnconfigured = false,
}: ExperienceItemProps) {
  const dateLabel = formatDateRange(item.start, item.end);

  if (compact) {
    return (
      <div className="py-2.5 first:pt-0 last:pb-0">
        <div className="flex items-baseline justify-between gap-2">
          <p className="font-heading text-xs font-semibold text-[var(--text)]">{item.org}</p>
          <span className="shrink-0 text-right font-heading text-[11px] text-[var(--text-muted)]">
            {dateLabel}
          </span>
        </div>
        <p className="mt-0.5 font-body text-xs text-[var(--text-muted)]">
          {[item.role, item.project].filter(Boolean).join(" · ")}
        </p>
      </div>
    );
  }

  return (
    <article className="border-b border-[var(--divider)] px-4 py-5 transition-colors duration-150 hover:bg-[var(--hover)] sm:px-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div className="flex items-center gap-2">
          <h3 className="font-heading text-[15px] font-semibold text-[var(--text)]">{item.org}</h3>
          {item.link || !hideUnconfigured ? (
            <MaybeLink
              href={item.link}
              hideUnconfigured={hideUnconfigured}
              external
              ariaLabel={
                item.link
                  ? `${item.org} link (opens in a new tab)`
                  : `${item.org} link not configured yet`
              }
              className="inline-flex items-center text-[var(--text-muted)] hover:text-[var(--text)]"
              inertClassName="text-[var(--text-inert)]"
            >
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </MaybeLink>
          ) : null}
        </div>
        <time className="font-heading text-xs text-[var(--text-muted)]">{dateLabel}</time>
      </div>

      <p className="mt-1 font-heading text-sm text-[var(--text)]">
        {[item.role, item.project].filter(Boolean).join(" · ")}
      </p>

      {item.summary ? (
        <p className="mt-2 font-body text-sm leading-relaxed text-[var(--text-muted)]">
          <FormattedText text={item.summary} />
        </p>
      ) : null}
    </article>
  );
}
