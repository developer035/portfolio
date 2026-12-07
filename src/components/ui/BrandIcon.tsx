import { getBrandIcon } from "@/lib/icons";

interface BrandIconProps {
  name: string;
  className?: string;
}

export function BrandIcon({ name, className = "h-3.5 w-3.5" }: BrandIconProps) {
  const icon = getBrandIcon(name);
  if (!icon) {
    return null;
  }

  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={`shrink-0 ${className}`.trim()}
    >
      <path d={icon.path} />
    </svg>
  );
}
