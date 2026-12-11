import { BrandIcon } from "@/components/ui/BrandIcon";

interface TechChipProps {
  label: string;
  iconKey?: string;
  className?: string;
}

export function TechChip({ label, iconKey, className = "" }: TechChipProps) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-none bg-[var(--chip)] px-2.5 py-1 font-chip text-xs text-[var(--text)] transition-colors duration-150 hover:bg-[var(--hover)] ${className}`.trim()}
    >
      {iconKey ? (
        <BrandIcon name={iconKey} className="h-3.5 w-3.5 text-[var(--text-muted)]" />
      ) : null}
      <span>{label}</span>
    </span>
  );
}
