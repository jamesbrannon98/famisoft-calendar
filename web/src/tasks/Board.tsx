import { useMemo, useRef, useState } from "react";
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  closestCorners,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
  type UniqueIdentifier,
} from "@dnd-kit/core";
import { arrayMove } from "@dnd-kit/sortable";
import { taskStatuses, type TaskStatus, type Task } from "@/api/client";
import { BoardColumn } from "./BoardColumn";
import { ClearCompletedButton } from "./ClearCompletedButton";
import { QuickAddRow } from "./QuickAddRow";
import type { MoveDirection } from "./SortableTaskRow";
import { TaskRow } from "./TaskRow";
import { useTaskActions } from "./useTasks";

const columnTitles: Record<TaskStatus, string> = {
  toDo: "To Do",
  inProgress: "In Progress",
  done: "Done",
};

export type BoardColumns = Record<TaskStatus, Task[]>;

type ColumnIds = Record<TaskStatus, number[]>;

function idsOf(columns: BoardColumns): ColumnIds {
  return {
    toDo: columns.toDo.map((t) => t.id),
    inProgress: columns.inProgress.map((t) => t.id),
    done: columns.done.map((t) => t.id),
  };
}

function columnOf(id: UniqueIdentifier, ids: ColumnIds): TaskStatus | undefined {
  if (typeof id === "string") return taskStatuses.find((status) => status === id);
  return taskStatuses.find((status) => ids[status].includes(id));
}

function refocus(taskId: number) {
  requestAnimationFrame(() => {
    document.querySelector<HTMLElement>(`[data-task-title="${taskId}"]`)?.focus();
  });
}

interface BoardProps {
  columns: BoardColumns;
  onOpen: (task: Task) => void;
}

export function Board({ columns, onOpen }: BoardProps) {
  const actions = useTaskActions();
  const savedIds = useMemo(() => idsOf(columns), [columns]);
  const byId = useMemo(
    () => new Map([...columns.toDo, ...columns.inProgress, ...columns.done].map((t) => [t.id, t])),
    [columns],
  );

  const [dragIds, setDragIdsState] = useState<ColumnIds | null>(null);
  const dragIdsRef = useRef<ColumnIds | null>(null);
  function setDragIds(next: ColumnIds | null) {
    dragIdsRef.current = next;
    setDragIdsState(next);
  }
  const [activeId, setActiveId] = useState<number | null>(null);
  const ids = dragIds ?? savedIds;

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));

  function handleDragStart({ active }: DragStartEvent) {
    setActiveId(Number(active.id));
    setDragIds(savedIds);
  }

  function handleDragOver({ active, over }: DragOverEvent) {
    if (!over) return;
    const id = Number(active.id);
    const current = dragIdsRef.current ?? savedIds;
    const from = columnOf(id, current);
    const to = columnOf(over.id, current);
    if (!from || !to || from === to) return;

    const target = current[to];
    const overIndex = typeof over.id === "number" ? target.indexOf(over.id) : -1;
    let insertAt = target.length;
    if (overIndex !== -1) {
      const draggedTop = active.rect.current.translated?.top ?? 0;
      const belowOver = draggedTop > over.rect.top + over.rect.height / 2;
      insertAt = overIndex + (belowOver ? 1 : 0);
    }
    setDragIds({
      ...current,
      [from]: current[from].filter((x) => x !== id),
      [to]: [...target.slice(0, insertAt), id, ...target.slice(insertAt)],
    });
  }

  function handleDragEnd({ active, over }: DragEndEvent) {
    setActiveId(null);
    const id = Number(active.id);
    const current = dragIdsRef.current ?? savedIds;
    const column = columnOf(id, current);
    if (!over || !column) {
      setDragIds(null);
      return;
    }

    let ordered = current[column];
    if (typeof over.id === "number" && over.id !== id && ordered.includes(over.id)) {
      ordered = arrayMove(ordered, ordered.indexOf(id), ordered.indexOf(over.id));
    }

    const unchanged = column === byId.get(id)?.status && ordered.join() === savedIds[column].join();
    setDragIds(null);
    if (!unchanged) void actions.move(id, column, ordered);
  }

  function moveByKeyboard(task: Task, direction: MoveDirection) {
    const column = task.status;
    if (direction === "up" || direction === "down") {
      const list = savedIds[column];
      const from = list.indexOf(task.id);
      const to = from + (direction === "up" ? -1 : 1);
      if (from === -1 || to < 0 || to >= list.length) return;
      void actions.move(task.id, column, arrayMove(list, from, to)).then(() => refocus(task.id));
      return;
    }
    const next = taskStatuses[taskStatuses.indexOf(column) + (direction === "left" ? -1 : 1)];
    if (!next) return;
    // Newly done tasks go to the top of Done; anything else to the bottom of its column.
    const order = next === "done" ? [task.id, ...savedIds.done] : [...savedIds[next], task.id];
    void actions.move(task.id, next, order).then(() => refocus(task.id));
  }

  const activeTask = activeId !== null ? byId.get(activeId) : undefined;
  const columnTasks = (status: TaskStatus) =>
    ids[status].map((id) => byId.get(id)).filter((t): t is Task => t !== undefined);

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCorners}
      onDragStart={handleDragStart}
      onDragOver={handleDragOver}
      onDragEnd={handleDragEnd}
      onDragCancel={() => {
        setActiveId(null);
        setDragIds(null);
      }}
    >
      <div className="overflow-x-auto pb-2">
        <div className="grid min-w-[54rem] grid-cols-3 divide-x rounded-lg border bg-card">
          <BoardColumn
            status="toDo"
            title={columnTitles.toDo}
            tasks={columnTasks("toDo")}
            onOpen={onOpen}
            onMove={moveByKeyboard}
            lastRow={<QuickAddRow status="toDo" />}
          />
          <BoardColumn
            status="inProgress"
            title={columnTitles.inProgress}
            tasks={columnTasks("inProgress")}
            onOpen={onOpen}
            onMove={moveByKeyboard}
            lastRow={<QuickAddRow status="inProgress" />}
          />
          <BoardColumn
            status="done"
            title={columnTitles.done}
            tasks={columnTasks("done")}
            onOpen={onOpen}
            onMove={moveByKeyboard}
            headerAction={
              <ClearCompletedButton
                count={columns.done.length}
                onConfirm={() => void actions.clearDone()}
              />
            }
          />
        </div>
      </div>

      <DragOverlay>
        {activeTask && (
          <ul>
            <TaskRow task={activeTask} onOpen={() => {}} dragging="overlay" />
          </ul>
        )}
      </DragOverlay>
    </DndContext>
  );
}
