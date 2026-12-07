interface DividerProps {
  className?: string;
}

export function Divider({ className = "" }: DividerProps) {
  return <hr className={`h-px w-full border-0 bg-[var(--divider)] ${className}`.trim()} />;
}
