import { TechChip } from "@/components/ui/TechChip";
import type { StackCategory } from "@/lib/types";

interface TechStackSectionProps {
  stack: StackCategory[];
  headingId?: string;
}

export function TechStackSection({
  stack,
  headingId = "tech-stack-heading",
}: TechStackSectionProps) {
  return (
    <section aria-labelledby={headingId}>
      <h2
        id={headingId}
        className="mb-3 font-heading text-sm font-bold tracking-tight text-[var(--text)]"
      >
        Tech Stack
      </h2>

      <div className="space-y-3">
        {stack.map((category) => (
          <div key={category.key}>
            <p className="mb-1.5 font-heading text-[11px] font-medium tracking-wide text-[var(--text-muted)] uppercase">
              {category.label}
            </p>
            <div className="flex flex-wrap gap-1.5">
              {category.items.map((item) => (
                <TechChip key={item.key} label={item.label} iconKey={item.icon} />
              ))}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
