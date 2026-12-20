import { useMemo, useState } from "react";
import type { Task, TaskStatus, User } from "@/api/client";
import { UserMenu, type PageLinks } from "@/app/UserMenu";
import { Button } from "@/components/ui/button";
import { Board, type BoardColumns } from "./Board";
import { TaskDialog } from "./TaskDialog";
import { TaskActionsContext, useTasks } from "./useTasks";

function orderTasks(tasks: Task[]): BoardColumns {
  const sorted = [...tasks].sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id);
  const inColumn = (status: TaskStatus) => sorted.filter((t) => t.status === status);
  return { toDo: inColumn("toDo"), inProgress: inColumn("inProgress"), done: inColumn("done") };
}

interface TasksPageProps {
  user: User;
  pages: PageLinks;
  onSignOut: () => void;
  onFamilyCode: () => void;
}

export default function TasksPage({ user, pages, onSignOut, onFamilyCode }: TasksPageProps) {
  const { tasks, loaded, problem, actions, reload } = useTasks();
  const columns = useMemo(() => orderTasks(tasks), [tasks]);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Task | undefined>();

  function openTask(task: Task) {
    setEditing(task);
    setDialogOpen(true);
  }

  return (
    <TaskActionsContext value={actions}>
      <div className="flex h-full flex-col">
        <header className="flex items-center gap-2 border-b px-3 py-2 sm:px-4 sm:py-3">
          <h1 className="mr-auto ml-1 text-base font-medium sm:text-xl">Tasks</h1>
          <UserMenu
            user={user}
            pages={pages}
            onFamilyCode={onFamilyCode}
            onSignOut={onSignOut}
            className="rounded-full md:hidden"
          />
        </header>

        {problem && (
          <div
            role="alert"
            className="flex items-center gap-2 border-b bg-destructive/10 px-4 py-2 text-sm text-destructive"
          >
            <span className="mr-auto">{problem}</span>
            <Button variant="outline" size="sm" onClick={() => void reload()}>
              Try again
            </Button>
          </div>
        )}

        <div className="min-h-0 flex-1 overflow-auto p-3 sm:p-6">
          {loaded && <Board columns={columns} onOpen={openTask} />}
        </div>
      </div>
      <TaskDialog open={dialogOpen} onOpenChange={setDialogOpen} task={editing} />
    </TaskActionsContext>
  );
}
