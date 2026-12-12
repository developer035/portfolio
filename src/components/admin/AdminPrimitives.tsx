"use client";

import { Eye, EyeOff, Search } from "lucide-react";
import {
  useMemo,
  useState,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";
import { BrandIcon } from "@/components/ui/BrandIcon";
import { FormattedText } from "@/components/ui/FormattedText";
import { listBrandIcons } from "@/lib/icons";

export const ADMIN_INPUT_CLASS =
  "w-full rounded-none border border-[var(--divider)] bg-[var(--bg)] px-3 py-2 font-body text-sm text-[var(--text)] placeholder:text-[var(--text-inert)] focus:border-[var(--accent)] focus:outline-none";

export const ADMIN_BTN_PRIMARY =
  "inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-none bg-[var(--accent)] px-3.5 py-2 font-heading text-xs font-semibold text-[var(--accent-fg)] transition-opacity duration-150 hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50";

export const ADMIN_BTN_SECONDARY =
  "inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-none border border-[var(--divider)] bg-[var(--bg-subtle)] px-3 py-1.5 font-heading text-xs font-medium text-[var(--text)] transition-colors duration-150 hover:bg-[var(--hover)] disabled:cursor-not-allowed disabled:opacity-50";

export const ADMIN_BTN_DANGER =
  "inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-none border border-red-500/40 bg-red-500/10 px-3 py-1.5 font-heading text-xs font-medium text-red-400 transition-colors duration-150 hover:bg-red-500/20 disabled:cursor-not-allowed disabled:opacity-50";

export function AdminSectionHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--divider)] pb-4">
      <div className="min-w-0">
        <h2 className="font-heading text-lg font-bold tracking-tight text-[var(--text)]">
          {title}
        </h2>
        {description ? (
          <p className="mt-1 font-body text-xs leading-relaxed text-[var(--text-muted)]">
            {description}
          </p>
        ) : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

export function AdminCard({
  title,
  subtitle,
  actions,
  children,
  className = "",
}: {
  title?: string;
  subtitle?: string;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`border border-[var(--divider)] bg-[var(--bg-subtle)] p-4 sm:p-5 ${className}`.trim()}
    >
      {title || actions ? (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--divider)] pb-3">
          <div>
            {title ? (
              <h3 className="font-heading text-sm font-semibold text-[var(--text)]">{title}</h3>
            ) : null}
            {subtitle ? (
              <p className="mt-0.5 font-body text-xs text-[var(--text-muted)]">{subtitle}</p>
            ) : null}
          </div>
          {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
        </div>
      ) : null}
      {children}
    </section>
  );
}

export function AdminField({
  label,
  hint,
  htmlFor,
  children,
}: {
  label: string;
  hint?: string;
  htmlFor?: string;
  children: ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-2">
        <label
          htmlFor={htmlFor}
          className="font-heading text-xs font-semibold tracking-wide text-[var(--text)]"
        >
          {label}
        </label>
        {hint ? (
          <span className="font-body text-[11px] text-[var(--text-inert)]">{hint}</span>
        ) : null}
      </div>
      {children}
    </div>
  );
}

export function AdminInput(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={`${ADMIN_INPUT_CLASS} ${props.className ?? ""}`.trim()} />;
}

export function AdminTextarea(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={`${ADMIN_INPUT_CLASS} ${props.className ?? ""}`.trim()} />;
}

export function AdminSelect(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={`${ADMIN_INPUT_CLASS} ${props.className ?? ""}`.trim()} />;
}

export function FormattedTextField({
  label,
  hint,
  value,
  onChange,
  rows = 3,
  maxLength,
  placeholder,
  id,
}: {
  label: string;
  hint?: string;
  value: string;
  onChange: (value: string) => void;
  rows?: number;
  maxLength?: number;
  placeholder?: string;
  id?: string;
}) {
  const [showPreview, setShowPreview] = useState(true);

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label
          htmlFor={id}
          className="font-heading text-xs font-semibold tracking-wide text-[var(--text)]"
        >
          {label}
        </label>
        <div className="flex items-center gap-3">
          {hint ? (
            <span className="font-body text-[11px] text-[var(--text-inert)]">{hint}</span>
          ) : null}
          {maxLength ? (
            <span className="font-chip text-[11px] text-[var(--text-inert)]">
              {value.length}/{maxLength}
            </span>
          ) : null}
          <button
            type="button"
            onClick={() => setShowPreview((prev) => !prev)}
            className="inline-flex cursor-pointer items-center gap-1 font-heading text-[11px] text-[var(--link)] hover:underline"
          >
            {showPreview ? (
              <>
                <EyeOff className="h-3 w-3" aria-hidden="true" />
                <span>Hide preview</span>
              </>
            ) : (
              <>
                <Eye className="h-3 w-3" aria-hidden="true" />
                <span>Show preview</span>
              </>
            )}
          </button>
        </div>
      </div>

      <AdminTextarea
        id={id}
        rows={rows}
        maxLength={maxLength}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
      />

      <p className="font-chip text-[11px] text-[var(--text-inert)]">
        Supports **bold**, *italic*, `code`, and [link](https://...)
      </p>

      {showPreview && value.trim() ? (
        <div className="border-l-2 border-[var(--accent)] bg-[var(--bg)] px-3 py-2 font-body text-sm leading-relaxed text-[var(--text-muted)]">
          <FormattedText text={value} />
        </div>
      ) : null}
    </div>
  );
}

export function BrandIconPicker({
  value,
  onChange,
  allowEmpty = true,
  label = "Icon",
}: {
  value: string;
  onChange: (nextKey: string) => void;
  allowEmpty?: boolean;
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const allIcons = useMemo(() => listBrandIcons(), []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return allIcons;
    return allIcons.filter((item) => item.key.includes(q) || item.title.toLowerCase().includes(q));
  }, [allIcons, query]);

  return (
    <div className="space-y-1.5">
      <span className="block font-heading text-xs font-semibold text-[var(--text)]">{label}</span>
      <div className="flex items-center gap-2">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center border border-[var(--divider)] bg-[var(--bg)] text-[var(--text)]">
          {value ? (
            <BrandIcon name={value} className="h-4 w-4" fallback="globe" />
          ) : (
            <span className="font-chip text-[10px] text-[var(--text-inert)]">none</span>
          )}
        </div>
        <AdminInput
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder="e.g. github, kotlin, nextdotjs"
        />
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          className={`${ADMIN_BTN_SECONDARY} shrink-0`}
        >
          {open ? "Close" : "Pick"}
        </button>
      </div>

      {open ? (
        <div className="border border-[var(--divider)] bg-[var(--bg)] p-2.5">
          <div className="mb-2 flex items-center gap-2 border-b border-[var(--divider)] pb-2">
            <Search className="h-3.5 w-3.5 text-[var(--text-muted)]" aria-hidden="true" />
            <input
              type="text"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Filter icons (react, docker, youtube...)"
              className="w-full bg-transparent font-body text-xs text-[var(--text)] placeholder:text-[var(--text-inert)] focus:outline-none"
            />
            {allowEmpty ? (
              <button
                type="button"
                onClick={() => {
                  onChange("");
                  setOpen(false);
                }}
                className="shrink-0 cursor-pointer font-heading text-[11px] text-[var(--text-muted)] hover:text-[var(--text)]"
              >
                Clear
              </button>
            ) : null}
          </div>

          <div className="grid max-h-48 grid-cols-2 gap-1 overflow-y-auto sm:grid-cols-3 md:grid-cols-4">
            {filtered.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => {
                  onChange(item.key);
                  setOpen(false);
                }}
                className={`flex cursor-pointer items-center gap-2 px-2 py-1.5 text-left font-chip text-xs transition-colors hover:bg-[var(--hover)] ${
                  value === item.key
                    ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                    : "text-[var(--text)]"
                }`}
              >
                <BrandIcon name={item.key} className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{item.key}</span>
              </button>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
