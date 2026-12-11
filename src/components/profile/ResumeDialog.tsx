"use client";

import { m, useReducedMotion } from "framer-motion";
import { ArrowUpRight, Download, X } from "lucide-react";
import { useEffect, useRef } from "react";
import { Divider } from "@/components/ui/Divider";

interface ResumeDialogProps {
  isOpen: boolean;
  sessionId: number;
  resumeUrl: string;
  fileName: string;
  ownerName: string;
  onClose: () => void;
}

export function ResumeDialog({
  isOpen,
  sessionId,
  resumeUrl,
  fileName,
  ownerName,
  onClose,
}: ResumeDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const prefersReduced = useReducedMotion();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen && !dialog.open) {
      dialog.showModal();
    } else if (!isOpen && dialog.open) {
      dialog.close();
    }
  }, [isOpen]);

  return (
    <dialog
      ref={dialogRef}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === dialogRef.current) {
          onClose();
        }
      }}
      aria-labelledby="resume-dialog-title"
      className="m-auto h-[88dvh] w-[calc(100%-2rem)] max-w-4xl overflow-hidden rounded-none bg-[var(--bg-subtle)] p-0 text-[var(--text)]"
    >
      {isOpen ? (
        <m.div
          key={sessionId}
          initial={prefersReduced ? false : { opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: prefersReduced ? 0 : 0.15, ease: "easeOut" }}
          className="flex h-full flex-col"
        >
          <div className="flex items-center justify-between gap-4 px-5 py-3.5">
            <h2
              id="resume-dialog-title"
              className="truncate font-heading text-base font-bold tracking-tight"
            >
              {ownerName} — Resume
            </h2>

            <div className="flex shrink-0 items-center gap-2">
              <a
                href={resumeUrl}
                download={fileName}
                aria-label="Download resume PDF"
                title="Download PDF"
                className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-none bg-[var(--chip)] px-2.5 font-heading text-xs font-medium text-[var(--text)] transition-colors duration-150 hover:bg-[var(--hover)]"
              >
                <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="hidden sm:inline">Download</span>
              </a>

              <a
                href={resumeUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Open resume PDF in new tab"
                title="Open in new tab"
                className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-none bg-[var(--chip)] px-2.5 font-heading text-xs font-medium text-[var(--text)] transition-colors duration-150 hover:bg-[var(--hover)]"
              >
                <span className="hidden sm:inline">New tab</span>
                <ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              </a>

              <button
                type="button"
                onClick={onClose}
                aria-label="Close resume dialog"
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-none bg-[var(--chip)] text-[var(--text)] transition-colors duration-150 hover:bg-[var(--hover)]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          <Divider />

          <div className="min-h-0 flex-1 bg-[var(--bg)]">
            <iframe
              src={resumeUrl}
              title={`${ownerName} Resume PDF`}
              className="h-full w-full border-0"
            />
          </div>
        </m.div>
      ) : null}
    </dialog>
  );
}
