import { useState, type FormEvent } from "react";
import {
  createEvent,
  deleteEvent,
  errorMessage,
  updateEvent,
  type CalendarEvent,
  type EventFields,
} from "@/api/client";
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
import {
  fieldsFromTimes,
  isComplete,
  isValidRange,
  moveStart,
  timesOf,
  type EventTimes,
} from "@/lib/times";

export type EventDialogTarget =
  | { kind: "new"; title: string; times: EventTimes }
  | { kind: "edit"; event: CalendarEvent };

interface EventDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  target?: EventDialogTarget;
  onChanged: () => void;
}

export function EventDialog({ open, onOpenChange, target, onChanged }: EventDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-lg">
        {target && (
          <EventForm
            key={target.kind === "edit" ? `${target.event.id}-${target.event.updatedAt}` : "new"}
            target={target}
            onDone={() => onOpenChange(false)}
            onChanged={onChanged}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

interface EventFormProps {
  target: EventDialogTarget;
  onDone: () => void;
  onChanged: () => void;
}

function EventForm({ target, onDone, onChanged }: EventFormProps) {
  const event = target.kind === "edit" ? target.event : undefined;
  const [title, setTitle] = useState(event?.title ?? (target.kind === "new" ? target.title : ""));
  const [times, setTimes] = useState<EventTimes>(() =>
    target.kind === "edit" ? timesOf(target.event) : target.times,
  );
  const [location, setLocation] = useState(event?.location ?? "");
  const [notes, setNotes] = useState(event?.notes ?? "");
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const complete = isComplete(times);
  const rangeOk = isValidRange(times);

  function changeStart(startDate: string, startTime: string) {
    // Keep the event's length while the times make sense; otherwise just take the new start.
    const next = { ...times, startDate, startTime };
    setTimes(isComplete(next) && rangeOk ? moveStart(times, startDate, startTime) : next);
  }

  async function run(action: () => Promise<unknown>, failure: string) {
    setBusy(true);
    setError(null);
    try {
      await action();
      onChanged();
      onDone();
    } catch (err) {
      setError(`${failure}: ${errorMessage(err)}`);
      setBusy(false);
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!rangeOk) return;
    const fields: EventFields = {
      title: title.trim(),
      ...fieldsFromTimes(times),
      location: location.trim(),
      notes,
    };
    void run(
      () => (event ? updateEvent(event.id, fields) : createEvent(fields)),
      "Couldn't save",
    );
  }

  function handleDelete() {
    if (event) void run(() => deleteEvent(event.id), "Couldn't delete");
  }

  return (
    <form onSubmit={handleSubmit} className="grid gap-4">
      <DialogHeader>
        <DialogTitle>{event ? "Edit event" : "New event"}</DialogTitle>
        <DialogDescription className="sr-only">
          {event ? "Change the details of this event." : "Add an event to the calendar."}
        </DialogDescription>
      </DialogHeader>

      <div className="grid gap-1.5">
        <Label htmlFor="event-title">Title</Label>
        <Input
          id="event-title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Add title"
          maxLength={200}
          autoFocus
        />
      </div>

      <div className="grid gap-2">
        <label className="flex w-fit cursor-pointer items-center gap-2 text-sm font-medium">
          <input
            type="checkbox"
            checked={times.allDay}
            onChange={(e) => setTimes({ ...times, allDay: e.target.checked })}
            className="size-4 accent-primary"
          />
          All day
        </label>

        <div className="flex flex-wrap items-end gap-x-4 gap-y-2">
          <div className="grid gap-1.5">
            <Label htmlFor="event-start-date">Starts</Label>
            <div className="flex gap-2">
              <Input
                id="event-start-date"
                type="date"
                value={times.startDate}
                onChange={(e) => changeStart(e.target.value, times.startTime)}
                className="w-fit"
              />
              {!times.allDay && (
                <Input
                  type="time"
                  aria-label="Start time"
                  value={times.startTime}
                  onChange={(e) => changeStart(times.startDate, e.target.value)}
                  className="w-fit"
                />
              )}
            </div>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="event-end-date">Ends</Label>
            <div className="flex gap-2">
              <Input
                id="event-end-date"
                type="date"
                value={times.endDate}
                onChange={(e) => setTimes({ ...times, endDate: e.target.value })}
                className="w-fit"
              />
              {!times.allDay && (
                <Input
                  type="time"
                  aria-label="End time"
                  value={times.endTime}
                  onChange={(e) => setTimes({ ...times, endTime: e.target.value })}
                  className="w-fit"
                />
              )}
            </div>
          </div>
        </div>
        {complete && !rangeOk && (
          <p className="text-sm text-destructive">The end must be after the start.</p>
        )}
      </div>

      <div className="grid gap-1.5">
        <Label htmlFor="event-location">Location</Label>
        <Input
          id="event-location"
          value={location}
          onChange={(e) => setLocation(e.target.value)}
          maxLength={200}
        />
      </div>

      <div className="grid gap-1.5">
        <Label htmlFor="event-notes">Notes</Label>
        <Textarea
          id="event-notes"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          rows={3}
          maxLength={5000}
        />
      </div>

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}

      <DialogFooter className="sm:justify-between">
        {!event ? (
          <span />
        ) : confirmingDelete ? (
          <div className="flex items-center gap-2">
            <span className="text-sm">Delete this event?</span>
            <Button type="button" variant="destructive" onClick={handleDelete} disabled={busy}>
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
          <Button type="submit" disabled={!rangeOk || busy}>
            {busy ? "Saving…" : "Save"}
          </Button>
        </div>
      </DialogFooter>
    </form>
  );
}
