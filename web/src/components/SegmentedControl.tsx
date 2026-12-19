import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  icon?: LucideIcon;
}

interface SegmentedControlProps<T extends string> {
  label: string;
  options: SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
}

export function SegmentedControl<T extends string>({
  label,
  options,
  value,
  onChange,
  className,
}: SegmentedControlProps<T>) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={cn(
        "inline-grid auto-cols-fr grid-flow-col rounded-lg border bg-muted p-1",
        className,
      )}
    >
      {options.map(({ value: optionValue, label: optionLabel, icon: Icon }) => {
        const checked = value === optionValue;
        return (
          <label
            key={optionValue}
            className={cn(
              "flex cursor-pointer items-center justify-center gap-2 rounded-md px-3 py-1.5 text-sm whitespace-nowrap transition-colors",
              "has-focus-visible:ring-2 has-focus-visible:ring-ring",
              checked
                ? "bg-background font-medium text-foreground"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <input
              type="radio"
              name={label}
              value={optionValue}
              checked={checked}
              onChange={() => onChange(optionValue)}
              className="sr-only"
            />
            {Icon && <Icon className="size-4" aria-hidden />}
            {optionLabel}
          </label>
        );
      })}
    </div>
  );
}
