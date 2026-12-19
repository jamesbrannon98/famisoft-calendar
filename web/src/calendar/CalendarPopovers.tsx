import { useState, type FormEvent, type ReactNode } from "react";
import { AlignLeft, MapPin, Pencil, Trash2, UserRound, X } from "lucide-react";
import {
  createEvent,
  deleteEvent,
  errorMessage,
  type CalendarEvent,
} from "@/api/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverAnchor, PopoverContent } from "@/components/ui/popover";
import { defaultEventColor } from "@/lib/colors";
import { fieldsFromTimes, formatTimes, timesOf, type EventTimes } from "@/lib/times";
import { untitled, type Anchor } from "./anchors";

function AnchoredPopover({
  anchor,
  onClose,
  label,
  children,
}: {
  anchor: Anchor;
  onClose: () => void;
  label: string;
  children: ReactNode;
}) {
  return (
    <Popover open onOpenChange={(open) => !open && onClose()}>
      <PopoverAnchor virtualRef={{ current: anchor }} />
      <PopoverContent
        side="right"
        align="start"
        collisionPadding={12}
        aria-label={label}
        className="w-80 max-w-[calc(100vw-1.5rem)] p-3"
        onCloseAutoFocus={(e) => e.preventDefault()}
      >
        {children}
      </PopoverContent>
    </Popover>
  );
}

function ErrorText({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p role="alert" className="text-sm text-destructive">
      {message}
    </p>
  );
}

interface QuickCreateProps {
  times: EventTimes;
  anchor: Anchor;
  onClose: () => void;
  onSaved: () => void;
  onMoreOptions: (title: string) => void;
}

export function QuickCreatePopover({
  times,
  anchor,
  onClose,
  onSaved,
  onMoreOptions,
}: QuickCreateProps) {
  const [title, setTitle] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await createEvent({
        title: title.trim(),
        ...fieldsFromTimes(times),
        location: "",
        notes: "",
      });
      onSaved();
      onClose();
    } catch (err) {
      setError(`Couldn't save: ${errorMessage(err)}`);
      setSaving(false);
    }
  }

  return (
    <AnchoredPopover anchor={anchor} onClose={onClose} label="New event">
      <div className="-mt-1 -mr-1 -mb-1.5 flex justify-end">
        <Button variant="ghost" size="icon-sm" aria-label="Close" onClick={onClose}>
          <X />
        </Button>
      </div>
      <form onSubmit={handleSubmit} className="grid gap-3">
        <Input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Add title"
          aria-label="Title"
          maxLength={200}
          autoFocus
        />
        <p className="text-sm text-muted-foreground">{formatTimes(times)}</p>
        <ErrorText message={error} />
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={() => onMoreOptions(title)}>
            More options
          </Button>
          <Button type="submit" disabled={saving}>
            {saving ? "Saving…" : "Save"}
          </Button>
        </div>
      </form>
    </AnchoredPopover>
  );
}

interface EventDetailsProps {
  event: CalendarEvent;
  anchor: Anchor;
  onClose: () => void;
  onEdit: () => void;
  onDeleted: () => void;
}

export function EventDetailsPopover({
  event,
  anchor,
  onClose,
  onEdit,
  onDeleted,
}: EventDetailsProps) {
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleDelete() {
    setDeleting(true);
    setError(null);
    try {
      await deleteEvent(event.id);
      onDeleted();
      onClose();
    } catch (err) {
      setError(`Couldn't delete: ${errorMessage(err)}`);
      setDeleting(false);
    }
  }

  return (
    <AnchoredPopover anchor={anchor} onClose={onClose} label={event.title || untitled}>
      <div className="-mt-1 -mr-1 flex justify-end">
        <Button variant="ghost" size="icon-sm" aria-label="Edit event" onClick={onEdit}>
          <Pencil />
        </Button>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Delete event"
          onClick={() => setConfirmingDelete(true)}
        >
          <Trash2 />
        </Button>
        <Button variant="ghost" size="icon-sm" aria-label="Close" onClick={onClose}>
          <X />
        </Button>
      </div>

      <div className="grid grid-cols-[1rem_1fr] items-start gap-x-3 gap-y-2">
        <span
          className="mt-1.5 size-3 rounded-sm"
          style={{ backgroundColor: defaultEventColor }}
          aria-hidden="true"
        />
        <div>
          <div className="text-base font-medium break-words">{event.title || untitled}</div>
          <div className="text-sm text-muted-foreground">{formatTimes(timesOf(event))}</div>
        </div>

        {event.location && (
          <>
            <MapPin className="mt-0.5 size-4 text-muted-foreground" aria-label="Location" />
            <div className="text-sm break-words">{event.location}</div>
          </>
        )}

        {event.notes && (
          <>
            <AlignLeft className="mt-0.5 size-4 text-muted-foreground" aria-label="Notes" />
            <div className="text-sm break-words whitespace-pre-wrap">{event.notes}</div>
          </>
        )}

        {event.createdBy && (
          <>
            <UserRound className="mt-0.5 size-4 text-muted-foreground" aria-hidden="true" />
            <div className="text-sm text-muted-foreground">
              Added by {event.createdBy}
              {event.updatedBy && event.updatedBy !== event.createdBy && (
                <>, last changed by {event.updatedBy}</>
              )}
            </div>
          </>
        )}
      </div>

      <ErrorText message={error} />
      {confirmingDelete && (
        <div className="flex items-center justify-end gap-2 border-t pt-2.5">
          <span className="mr-auto text-sm">Delete this event?</span>
          <Button variant="destructive" size="sm" onClick={handleDelete} disabled={deleting}>
            {deleting ? "Deleting…" : "Delete"}
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setConfirmingDelete(false)}>
            Keep
          </Button>
        </div>
      )}
    </AnchoredPopover>
  );
}
