import { ArrowUpRight, BookOpen, ExternalLink, Play } from "lucide-react";
import Image from "next/image";
import { BrandIcon } from "@/components/ui/BrandIcon";
import { FormattedText } from "@/components/ui/FormattedText";
import { TechChip } from "@/components/ui/TechChip";
import { TextLink } from "@/components/ui/TextLink";
import type { FeaturedFeedEntry } from "@/lib/types";

type ExternalFeaturedEntry = Extract<
  FeaturedFeedEntry,
  { kind: "youtube" | "blog" | "x_post" | "media" }
>;

interface FeaturedMediaCardProps {
  entry: ExternalFeaturedEntry;
}

function getKindMeta(kind: ExternalFeaturedEntry["kind"]) {
  switch (kind) {
    case "youtube":
      return {
        badge: "YouTube",
        cta: "Watch",
        icon: <BrandIcon name="youtube" className="h-4 w-4 text-[var(--text-muted)]" />,
      };
    case "x_post":
      return {
        badge: "X Post",
        cta: "View Post",
        icon: <BrandIcon name="x" className="h-4 w-4 text-[var(--text-muted)]" />,
      };
    case "blog":
      return {
        badge: "Article",
        cta: "Read Article",
        icon: <BookOpen className="h-4 w-4 text-[var(--text-muted)]" aria-hidden="true" />,
      };
    case "media":
      return {
        badge: "Featured",
        cta: "Open",
        icon: <ExternalLink className="h-4 w-4 text-[var(--text-muted)]" aria-hidden="true" />,
      };
  }
}

export function FeaturedMediaCard({ entry }: FeaturedMediaCardProps) {
  const meta = getKindMeta(entry.kind);

  return (
    <article className="group relative border-b border-[var(--divider)] px-4 py-5 transition-colors duration-150 hover:bg-[var(--hover)] sm:px-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-stretch sm:gap-5">
        <div className="flex min-w-0 flex-1 items-start gap-3.5">
          <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-none bg-[var(--chip)] text-[var(--text-muted)]">
            {meta.icon}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="min-w-0 font-heading text-[15px] font-semibold tracking-tight text-[var(--text)]">
                {entry.url ? (
                  <a
                    href={entry.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:underline underline-offset-4"
                  >
                    {entry.title}
                  </a>
                ) : (
                  entry.title
                )}
              </h3>

              <span className="font-heading text-xs text-[var(--text-muted)]">
                {[meta.badge, entry.subtitle].filter(Boolean).join(" · ")}
              </span>
            </div>

            {entry.summary ? (
              <p className="mt-1.5 font-body text-sm leading-relaxed text-[var(--text-muted)]">
                <FormattedText text={entry.summary} />
              </p>
            ) : null}

            {entry.tags && entry.tags.length > 0 ? (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {entry.tags.map((tag) => (
                  <TechChip key={tag} label={tag} />
                ))}
              </div>
            ) : null}

            {entry.url ? (
              <div className="mt-3 flex flex-wrap items-center gap-4">
                <TextLink
                  href={entry.url}
                  hideUnconfigured={false}
                  external
                  className="relative z-10"
                >
                  <span>{meta.cta}</span>
                  <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                </TextLink>
              </div>
            ) : null}
          </div>
        </div>

        {entry.thumbnail ? (
          <div className="relative aspect-video w-full shrink-0 overflow-hidden rounded-xl bg-[var(--chip)] sm:aspect-auto sm:w-44 sm:self-stretch md:w-48">
            <Image
              src={entry.thumbnail}
              alt={`${entry.title} preview`}
              fill
              sizes="(max-width: 640px) 100vw, 192px"
              loading="lazy"
              className="object-cover"
            />
            {entry.kind === "youtube" ? (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/20 text-white"
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-black/70">
                  <Play className="h-3.5 w-3.5 fill-current" />
                </span>
              </span>
            ) : null}
          </div>
        ) : entry.kind === "youtube" && entry.embedUrl ? (
          <div className="relative aspect-video w-full shrink-0 overflow-hidden rounded-xl bg-[var(--chip)] sm:w-48 md:w-52">
            <iframe
              src={entry.embedUrl}
              title={entry.title}
              loading="lazy"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
              className="h-full w-full border-0"
            />
          </div>
        ) : null}
      </div>
    </article>
  );
}
