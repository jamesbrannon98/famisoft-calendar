import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

export const TITLE_LAYOUT = "flex min-w-0 flex-1 items-center gap-3 rounded-md px-1 py-2.5";

interface InlineTextFieldProps extends Omit<ComponentProps<"input">, "className"> {
  hint: string;
}

export function InlineTextField({ hint, ...inputProps }: InlineTextFieldProps) {
  return (
    <div
      className={cn(TITLE_LAYOUT, "bg-background ring-2 ring-ring")}
      // Pressing anywhere in the field mustn't start dragging the row...
      onPointerDown={(e) => e.stopPropagation()}
      // ...and clicking beside the text (e.g. on the hint) keeps editing instead of leaving.
      onMouseDown={(e) => {
        if (e.target !== e.currentTarget.querySelector("input")) e.preventDefault();
      }}
    >
      <input
        {...inputProps}
        className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted-foreground"
      />
      <span className="shrink-0 text-xs text-muted-foreground" aria-hidden="true">
        {hint}
      </span>
    </div>
  );
}
