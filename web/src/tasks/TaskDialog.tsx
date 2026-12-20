import { useState, type FormEvent } from "react";
import { UserRound } from "lucide-react";
import type { Task } from "@/api/client";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useTaskActions } from "./useTasks";

interface TaskDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  task?: Task;
}

export function TaskDialog({ open, onOpenChange, task }: TaskDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        {task && <TaskForm key={task.id} task={task} onDone={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  );
}

function TaskForm({ task, onDone }: { task: Task; onDone: () => void }) {
  const actions = useTaskActions();
  const [title, setTitle] = useState(task.title);
  const [notes, setNotes] = useState(task.notes);
  const [dueDate, setDueDate] = useState(task.dueDate);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const canSave = title.trim() !== "";

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!canSave) return;
    void actions.update(task, {
      title: title.trim(),
      notes: notes.trim(),
      dueDate: /^\d{4}-\d{2}-\d{2}$/.test(dueDate) ? dueDate : "",
    });
    onDone();
  }

  function handleDelete() {
    void actions.remove(task.id);
    onDone();
  }

  const byline = [
    task.createdBy && `Added by ${task.createdBy}`,
    task.updatedBy && task.updatedBy !== task.createdBy && `last changed by ${task.updatedBy}`,
  ]
    .filter(Boolean)
    .join(", ");

  return (
    <form onSubmit={handleSubmit} className="grid gap-4">
      <DialogHeader>
        <DialogTitle>Edit task</DialogTitle>
        <DialogDescription className="sr-only">Change the details of this task.</DialogDescription>
      </DialogHeader>

      <div className="grid gap-1.5">
        <Label htmlFor="task-title">Title</Label>
        <Input
          id="task-title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          autoFocus
          required
        />
      </div>

      <div className="grid gap-1.5">
        <Label htmlFor="task-notes">Notes</Label>
        <Textarea
          id="task-notes"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          rows={3}
        />
      </div>

      <div className="grid gap-1.5">
        <Label htmlFor="task-due">Due date</Label>
        <Input
          id="task-due"
          type="date"
          value={dueDate}
          onChange={(e) => setDueDate(e.target.value)}
          className="w-fit"
        />
      </div>

      {byline && (
        <p className="flex items-center gap-2 text-xs text-muted-foreground">
          <UserRound className="size-3.5" aria-hidden />
          {byline}
        </p>
      )}

      <DialogFooter className="sm:justify-between">
        {confirmingDelete ? (
          <div className="flex items-center gap-2">
            <span className="text-sm">Delete this task?</span>
            <Button type="button" variant="destructive" onClick={handleDelete}>
              Delete
            </Button>
            <Button type="button" variant="ghost" onClick={() => setConfirmingDelete(false)}>
              Keep
            </Button>
          </div>
        ) : (
          <Button type="button" variant="destructive" onClick={() => setConfirmingDelete(true)}>
            Delete…
          </Button>
        )}
        <div className="flex gap-2">
          <Button type="button" variant="outline" onClick={onDone}>
            Cancel
          </Button>
          <Button type="submit" disabled={!canSave}>
            Save
          </Button>
        </div>
      </DialogFooter>
    </form>
  );
}
