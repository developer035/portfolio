"use client";

import { FileText } from "lucide-react";
import dynamic from "next/dynamic";
import { useCallback, useRef, useState } from "react";

const LazyResumeDialog = dynamic(
  () => import("@/components/profile/ResumeDialog").then((mod) => mod.ResumeDialog),
  { ssr: false }
);

interface ResumeButtonProps {
  resumePath: string;
  ownerName: string;
}

export function ResumeButton({ resumePath, ownerName }: ResumeButtonProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [hasLoadedDialog, setHasLoadedDialog] = useState(false);
  const [sessionId, setSessionId] = useState(0);
  const triggerRef = useRef<HTMLButtonElement>(null);

  const trimmed = resumePath.trim();
  const isRemote = trimmed.startsWith("https://") || trimmed.startsWith("http://");
  const resumeUrl = isRemote ? trimmed : encodeURI(trimmed);
  const rawSegment = trimmed.split("?")[0]?.split("/").filter(Boolean).pop() ?? "resume.pdf";
  let fileName = rawSegment;
  try {
    fileName = decodeURIComponent(rawSegment);
  } catch {
    fileName = rawSegment;
  }

  const handleOpen = useCallback(() => {
    setSessionId((prev) => prev + 1);
    setHasLoadedDialog(true);
    setIsOpen(true);
  }, []);

  const handleClose = useCallback(() => {
    setIsOpen(false);
    const trigger = triggerRef.current;
    if (trigger && trigger.isConnected) {
      requestAnimationFrame(() => trigger.focus());
    }
  }, []);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={handleOpen}
        aria-label="Open resume PDF"
        className="inline-flex cursor-pointer items-center gap-1.5 font-heading text-sm font-medium text-[var(--text)] underline-offset-4 hover:underline"
      >
        <FileText className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>Resume</span>
      </button>

      {hasLoadedDialog ? (
        <LazyResumeDialog
          isOpen={isOpen}
          sessionId={sessionId}
          resumeUrl={resumeUrl}
          fileName={fileName}
          ownerName={ownerName}
          onClose={handleClose}
        />
      ) : null}
    </>
  );
}
