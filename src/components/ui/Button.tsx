import type { ButtonHTMLAttributes, ReactNode } from "react";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary";
  size?: "sm" | "md";
  children: ReactNode;
}

export function Button({
  variant = "primary",
  size = "md",
  className = "",
  type = "button",
  children,
  ...props
}: ButtonProps) {
  const variantStyles =
    variant === "primary"
      ? "bg-[var(--accent)] text-[var(--accent-fg)] transition-opacity duration-150 hover:opacity-90"
      : "bg-[var(--chip)] text-[var(--text)] transition-colors duration-150 hover:bg-[var(--hover)]";

  const sizeStyles = size === "sm" ? "px-3 py-1.5 text-xs" : "px-4 py-2 text-sm";

  return (
    <button
      type={type}
      className={`inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-none font-heading font-semibold tracking-tight disabled:cursor-not-allowed disabled:opacity-60 ${variantStyles} ${sizeStyles} ${className}`.trim()}
      {...props}
    >
      {children}
    </button>
  );
}
