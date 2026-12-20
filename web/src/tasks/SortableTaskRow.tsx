import type { KeyboardEvent, PointerEventHandler } from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import type { Task } from "@/api/client";
import { TaskRow } from "./TaskRow";

export type MoveDirection = "up" | "down" | "left" | "right";

const directionOfKey: Record<string, MoveDirection | undefined> = {
  ArrowUp: "up",
  ArrowDown: "down",
  ArrowLeft: "left",
  ArrowRight: "right",
};

interface SortableTaskRowProps {
  task: Task;
  onOpen: (task: Task) => void;
  onMove: (task: Task, direction: MoveDirection) => void;
}

export function SortableTaskRow({ task, onOpen, onMove }: SortableTaskRowProps) {
  const { setNodeRef, listeners, transform, transition, isDragging } = useSortable({
    id: task.id,
  });

  function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    const direction = directionOfKey[event.key];
    if (!event.altKey || !direction) return;
    event.preventDefault();
    onMove(task, direction);
  }

  return (
    <TaskRow
      task={task}
      onOpen={onOpen}
      onTitleKeyDown={handleKeyDown}
      hint="Drag to move, or Alt+arrow keys"
      dragging={isDragging ? "placeholder" : undefined}
      rowProps={{
        ref: setNodeRef,
        onPointerDown: listeners?.onPointerDown as PointerEventHandler<HTMLLIElement> | undefined,
        style: { transform: CSS.Translate.toString(transform), transition },
      }}
    />
  );
}
