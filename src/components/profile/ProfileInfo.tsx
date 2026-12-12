import { FileText, GraduationCap } from "lucide-react";
import type { ReactNode } from "react";
import { Avatar } from "@/components/profile/Avatar";
import { Banner } from "@/components/profile/Banner";
import { ResumeButton } from "@/components/profile/ResumeButton";
import { MaybeLink } from "@/components/ui/MaybeLink";
import type { SiteConfig } from "@/lib/types";

interface ProfileInfoProps {
  config: SiteConfig;
  hireMeControl: ReactNode;
}

function renderAboutParagraph(paragraph: string) {
  const parts = paragraph.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-[var(--text)]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

export function ProfileInfo({ config, hireMeControl }: ProfileInfoProps) {
  const { identity, contact, appearance, assets } = config;
  const resumeHref = contact.resumeExists ? contact.resumePath : "";

  return (
    <section aria-label="Profile overview" className="pb-5">
      <Banner asset={assets.banner} ownerName={identity.name} />

      <div className="px-4 sm:px-6">
        {/* Avatar overlapping bottom-left + Hire Me & Resume on right */}
        <div className="relative z-10 -mt-12 flex items-end justify-between gap-4 sm:-mt-14">
          <Avatar asset={assets.avatar} ownerName={identity.name} />

          <div id="profile-hire-me-anchor" className="flex flex-wrap items-center gap-4 pb-1">
            {resumeHref ? (
              <ResumeButton resumePath={resumeHref} ownerName={identity.name} />
            ) : (
              <MaybeLink
                href=""
                hideUnconfigured={appearance.hideUnconfigured}
                ariaLabel="Resume (not configured yet)"
                unconfiguredTitle="Resume PDF not configured yet (/public/resume.pdf)"
                className="inline-flex items-center gap-1.5 font-heading text-sm font-medium text-[var(--text)] underline-offset-4 hover:underline"
                inertClassName="text-[var(--text-inert)] hover:no-underline"
              >
                <FileText className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Resume</span>
              </MaybeLink>
            )}

            {hireMeControl}
          </div>
        </div>

        {/* Name, handle, bio, education */}
        <div className="mt-4">
          <h1 className="font-heading text-xl font-bold tracking-tight text-[var(--text)] sm:text-2xl">
            {identity.name}
          </h1>
          <p className="mt-0.5 font-heading text-sm text-[var(--text-muted)]">{identity.handle}</p>

          <div className="mt-3 max-w-2xl space-y-2.5 font-body text-[15px] leading-relaxed text-[var(--text-muted)]">
            {identity.aboutParagraphs.map((paragraph, idx) => (
              <p key={idx}>{renderAboutParagraph(paragraph)}</p>
            ))}
          </div>

          {identity.education ? (
            <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[var(--text-muted)]">
              <span className="inline-flex items-center gap-1.5 font-heading">
                <GraduationCap className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{identity.education}</span>
              </span>
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}
