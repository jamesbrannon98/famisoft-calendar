import { useRef, useState, type ComponentProps, type KeyboardEvent } from "react";
import { EllipsisVertical, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import type { Task } from "@/api/client";
import { formatPlainDate } from "@/lib/times";
import { InlineTextField, TITLE_LAYOUT } from "./InlineTextField";
import { useTaskActions } from "./useTasks";

interface TaskRowProps {
  task: Task;
  onOpen: (task: Task) => void;
  rowProps?: ComponentProps<"li">;
  onTitleKeyDown?: (event: KeyboardEvent<HTMLButtonElement>) => void;
  hint?: string;
  dragging?: "overlay" | "placeholder";
}

export function TaskRow({ task, onOpen, rowProps, onTitleKeyDown, hint, dragging }: TaskRowProps) {
  const actions = useTaskActions();
  const done = task.status === "done";

  const [renaming, setRenaming] = useState(false);
  const [draft, setDraft] = useState("");
  const titleRef = useRef<HTMLButtonElement>(null);
  const finishedByKey = useRef(false);

  function startRenaming() {
    finishedByKey.current = false;
    setDraft(task.title);
    setRenaming(true);
  }

  function finishRenaming(save: boolean) {
    const title = draft.trim();
    if (save && title && title !== task.title) void actions.rename(task, title);
    setRenaming(false);
  }

  function handleTitleKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key === "Enter" || event.key === "F2") {
      event.preventDefault();
      startRenaming();
      return;
    }
    onTitleKeyDown?.(event);
  }

  function handleInputKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key !== "Enter" && event.key !== "Escape") return;
    event.preventDefault();
    finishedByKey.current = true;
    finishRenaming(event.key === "Enter");
    requestAnimationFrame(() => titleRef.current?.focus());
  }

  function handleInputBlur() {
    if (!finishedByKey.current) finishRenaming(true);
    finishedByKey.current = false;
  }

  const dueDate = task.dueDate && (
    <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
      {formatPlainDate(task.dueDate)}
    </span>
  );

  return (
    <li
      {...rowProps}
      className={cn(
        "flex items-center gap-3 border-b px-1 last:border-b-0",
        dragging === "overlay" && "rounded-md bg-muted shadow-sm",
        dragging === "placeholder" && "opacity-40",
        !dragging && "hover:bg-muted/50",
        rowProps?.className,
      )}
    >
      {renaming ? (
        <InlineTextField
          aria-label="Task title"
          hint="Enter to save · Esc to cancel"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={handleInputKeyDown}
          onBlur={handleInputBlur}
          autoFocus
          onFocus={(e) => e.currentTarget.select()}
        />
      ) : (
        <button
          ref={titleRef}
          data-task-title={task.id}
          type="button"
          onDoubleClick={startRenaming}
          onKeyDown={handleTitleKeyDown}
          title={["Double-click to rename", hint].filter(Boolean).join(" · ")}
          className={cn(
            TITLE_LAYOUT,
            "cursor-default text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
          )}
        >
          <span
            className={cn("min-w-0 flex-1 truncate", done && "text-muted-foreground line-through")}
          >
            {task.title}
          </span>
          {dueDate}
        </button>
      )}

      <div className="flex shrink-0 items-center">
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={`Edit details of "${task.title}"`}
          title="Edit details"
          onClick={() => onOpen(task)}
          className="text-muted-foreground"
        >
          <EllipsisVertical />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={`Delete "${task.title}"`}
          title="Delete"
          onClick={() => void actions.remove(task.id)}
          className="text-muted-foreground hover:text-destructive"
        >
          <X />
        </Button>
      </div>
    </li>
  );
}
