import { useState } from "react";
import { Button } from "@/components/ui/button";

interface ClearCompletedButtonProps {
  count: number;
  onConfirm: () => void;
}

export function ClearCompletedButton({ count, onConfirm }: ClearCompletedButtonProps) {
  const [confirming, setConfirming] = useState(false);

  if (count === 0) return null;

  if (!confirming) {
    return (
      <Button type="button" variant="ghost" size="xs" onClick={() => setConfirming(true)}>
        Clear completed
      </Button>
    );
  }

  return (
    <div
      role="group"
      aria-label="Confirm clearing completed tasks"
      className="flex items-center gap-1"
      onKeyDown={(e) => {
        if (e.key === "Escape") setConfirming(false);
      }}
    >
      <span className="mr-1 text-xs">
        Delete {count} {count === 1 ? "task" : "tasks"}?
      </span>
      <Button
        type="button"
        variant="destructive"
        size="xs"
        autoFocus
        onClick={() => {
          setConfirming(false);
          onConfirm();
        }}
      >
        Delete
      </Button>
      <Button type="button" variant="ghost" size="xs" onClick={() => setConfirming(false)}>
        Cancel
      </Button>
    </div>
  );
}
