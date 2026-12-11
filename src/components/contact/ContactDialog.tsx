"use client";

import { m, useReducedMotion } from "framer-motion";
import { Mail, X } from "lucide-react";
import { useEffect, useRef } from "react";
import { ContactForm } from "@/components/contact/ContactForm";
import { Divider } from "@/components/ui/Divider";

interface ContactDialogProps {
  isOpen: boolean;
  sessionId: number;
  initialSubject: string;
  contactEmail: string;
  turnstileSiteKey: string;
  onClose: () => void;
}

export function ContactDialog({
  isOpen,
  sessionId,
  initialSubject,
  contactEmail,
  turnstileSiteKey,
  onClose,
}: ContactDialogProps) {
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
      aria-labelledby="contact-dialog-title"
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-none bg-[var(--bg-subtle)] p-0 text-[var(--text)]"
    >
      {isOpen ? (
        <m.div
          key={sessionId}
          initial={prefersReduced ? false : { opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: prefersReduced ? 0 : 0.15, ease: "easeOut" }}
          className="p-6"
        >
          <div className="flex items-center justify-between gap-4 pb-4">
            <h2
              id="contact-dialog-title"
              className="font-heading text-base font-bold tracking-tight"
            >
              {initialSubject ? `Contact — ${initialSubject}` : "Get in Touch"}
            </h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close contact dialog"
              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-none bg-[var(--chip)] text-[var(--text)] transition-colors duration-150 hover:bg-[var(--hover)]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <Divider className="mb-4" />

          <ContactForm
            key={sessionId}
            initialSubject={initialSubject}
            turnstileSiteKey={turnstileSiteKey}
            onClose={onClose}
          />

          {contactEmail ? (
            <>
              <Divider className="my-4" />
              <p className="flex items-center gap-2 font-body text-xs text-[var(--text-muted)]">
                <Mail className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>
                  Or email me directly at{" "}
                  <a
                    href={`mailto:${contactEmail}${
                      initialSubject ? `?subject=${encodeURIComponent(initialSubject)}` : ""
                    }`}
                    className="font-heading font-medium text-[var(--link)] underline-offset-4 hover:underline"
                  >
                    {contactEmail}
                  </a>
                </span>
              </p>
            </>
          ) : null}
        </m.div>
      ) : null}
    </dialog>
  );
}
