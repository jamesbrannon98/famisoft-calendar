import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import {
  clearDoneTasks,
  createTask,
  deleteTask,
  errorMessage,
  listTasks,
  moveTask,
  updateTask,
  type TaskStatus,
  type Task,
  type TaskFields,
} from "@/api/client";

export interface TaskActions {
  create: (title: string, status: TaskStatus) => Promise<void>;
  update: (task: Task, fields: TaskFields) => Promise<void>;
  rename: (task: Task, title: string) => Promise<void>;
  move: (id: number, status: TaskStatus, order: number[]) => Promise<void>;
  remove: (id: number) => Promise<void>;
  clearDone: () => Promise<void>;
}

export function useTasks() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const reload = useCallback(() => {
    return listTasks().then(
      (list) => {
        setTasks(list);
        setLoaded(true);
      },
      (err: unknown) => setProblem(errorMessage(err)),
    );
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  const actions = useMemo<TaskActions>(() => {
    async function run(send: () => Promise<unknown>, show?: (list: Task[]) => Task[]) {
      if (show) setTasks(show);
      try {
        await send();
        setProblem(null);
      } catch (err) {
        setProblem(errorMessage(err));
      }
      await reload();
    }

    return {
      create: (title, status) => run(() => createTask({ title, notes: "", dueDate: "" }, status)),
      update: (task, fields) =>
        run(
          () => updateTask(task.id, fields),
          (list) => list.map((t) => (t.id === task.id ? { ...t, ...fields } : t)),
        ),
      rename: (task, title) =>
        run(
          () => updateTask(task.id, { title, notes: task.notes, dueDate: task.dueDate }),
          (list) => list.map((t) => (t.id === task.id ? { ...t, title } : t)),
        ),
      move: (id, status, order) =>
        run(
          () => moveTask(id, status, order),
          (list) =>
            list.map((t) => {
              const position = order.indexOf(t.id);
              if (t.id === id) return { ...t, status, sortOrder: position };
              if (t.status === status && position !== -1) return { ...t, sortOrder: position };
              return t;
            }),
        ),
      remove: (id) =>
        run(
          () => deleteTask(id),
          (list) => list.filter((t) => t.id !== id),
        ),
      clearDone: () => run(clearDoneTasks, (list) => list.filter((t) => t.status !== "done")),
    };
  }, [reload]);

  return { tasks, loaded, problem, actions, reload };
}

export const TaskActionsContext = createContext<TaskActions | null>(null);

export function useTaskActions(): TaskActions {
  const actions = useContext(TaskActionsContext);
  if (!actions) throw new Error("useTaskActions needs a TaskActionsContext");
  return actions;
}
