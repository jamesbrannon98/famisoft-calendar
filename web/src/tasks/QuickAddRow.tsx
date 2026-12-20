import { useRef, useState, type KeyboardEvent } from "react";
import { Plus } from "lucide-react";
import type { TaskStatus } from "@/api/client";
import { InlineTextField } from "./InlineTextField";
import { useTaskActions } from "./useTasks";

export function QuickAddRow({ status }: { status: Exclude<TaskStatus, "done"> }) {
  const actions = useTaskActions();
  const [adding, setAdding] = useState(false);
  const [title, setTitle] = useState("");
  const discarding = useRef(false);

  function save() {
    const trimmed = title.trim();
    if (trimmed) void actions.create(trimmed, status);
    setTitle("");
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter") {
      event.preventDefault();
      save();
    } else if (event.key === "Escape") {
      discarding.current = true;
      setTitle("");
      setAdding(false);
    }
  }

  function handleBlur() {
    if (!discarding.current) save();
    discarding.current = false;
    setAdding(false);
  }

  if (adding) {
    return (
      <li className="flex items-center px-1">
        <InlineTextField
          aria-label="New task title"
          placeholder="Task name"
          hint="Enter to add · Esc to cancel"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          onKeyDown={handleKeyDown}
          onBlur={handleBlur}
          autoFocus
        />
      </li>
    );
  }

  return (
    <li>
      <button
        type="button"
        onClick={() => {
          discarding.current = false;
          setAdding(true);
        }}
        className="flex w-full items-center gap-2 rounded-md px-2 py-2.5 text-left text-muted-foreground outline-none hover:bg-muted/50 hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <Plus className="size-4 shrink-0" aria-hidden="true" />
        Add task
      </button>
    </li>
  );
}
