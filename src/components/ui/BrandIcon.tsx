import { Globe } from "lucide-react";
import { getBrandIcon } from "@/lib/icons";

interface BrandIconProps {
  name: string;
  className?: string;
  fallback?: "globe";
}

export function BrandIcon({ name, className = "h-3.5 w-3.5", fallback }: BrandIconProps) {
  const icon = getBrandIcon(name);
  if (!icon) {
    if (fallback === "globe") {
      return <Globe aria-hidden="true" className={`shrink-0 ${className}`.trim()} />;
    }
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
