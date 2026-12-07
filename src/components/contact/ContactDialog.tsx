"use client";

import { X } from "lucide-react";
import { useEffect, useRef } from "react";

interface ContactDialogProps {
  isOpen: boolean;
  initialSubject: string;
  contactEmail: string;
  turnstileSiteKey: string;
  onClose: () => void;
}

export function ContactDialog({
  isOpen,
  initialSubject,
  contactEmail,
  onClose,
}: ContactDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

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
      className="m-auto w-full max-w-md rounded-none bg-[var(--bg)] p-6 text-[var(--text)]"
    >
      <div className="flex items-center justify-between pb-4">
        <h2 id="contact-dialog-title" className="font-heading text-lg font-bold">
          {initialSubject ? `Get in Touch — ${initialSubject}` : "Get in Touch"}
        </h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close contact dialog"
          className="inline-flex h-8 w-8 cursor-pointer items-center justify-center bg-[var(--chip)] text-[var(--text)] hover:bg-[var(--hover)]"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
      <p className="font-body text-sm text-[var(--text-muted)]">
        Contact form loading — email directly at{" "}
        <a href={`mailto:${contactEmail}`} className="text-[var(--link)] underline">
          {contactEmail}
        </a>
        .
      </p>
    </dialog>
  );
}
