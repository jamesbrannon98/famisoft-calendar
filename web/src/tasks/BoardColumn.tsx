import type { ReactNode } from "react";
import { useDroppable } from "@dnd-kit/core";
import { SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable";
import type { TaskStatus, Task } from "@/api/client";
import { SortableTaskRow, type MoveDirection } from "./SortableTaskRow";

interface BoardColumnProps {
  status: TaskStatus;
  title: string;
  tasks: Task[];
  onOpen: (task: Task) => void;
  onMove: (task: Task, direction: MoveDirection) => void;
  headerAction?: ReactNode;
  lastRow?: ReactNode;
}

export function BoardColumn({
  status,
  title,
  tasks,
  onOpen,
  onMove,
  headerAction,
  lastRow,
}: BoardColumnProps) {
  const { setNodeRef } = useDroppable({ id: status });
  const headingId = `column-${status}`;

  return (
    <section aria-labelledby={headingId} className="flex flex-col">
      <header className="flex min-h-11 items-center justify-between gap-2 border-b px-3 py-2">
        <h2 id={headingId} className="text-sm font-medium">
          {title} <span className="font-normal text-muted-foreground">{tasks.length}</span>
        </h2>
        {headerAction}
      </header>
      <SortableContext items={tasks} strategy={verticalListSortingStrategy}>
        <ul ref={setNodeRef} className="min-h-24 flex-1 p-1">
          {tasks.map((task) => (
            <SortableTaskRow key={task.id} task={task} onOpen={onOpen} onMove={onMove} />
          ))}
          {lastRow}
        </ul>
      </SortableContext>
    </section>
  );
}
