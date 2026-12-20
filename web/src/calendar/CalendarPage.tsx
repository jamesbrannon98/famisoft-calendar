import { useCallback, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Plus, RotateCw, X } from "lucide-react";
import FullCalendar, {
  useCalendarController,
  type CalendarRef,
  type DateSelectInfo,
  type DatesSetInfo,
  type EventChangeInfo,
  type EventClickInfo,
  type EventDisplayInfo,
  type EventInput,
  type EventSourceFuncInfo,
} from "@fullcalendar/react";
import dayGridPlugin from "@fullcalendar/react/daygrid";
import interactionPlugin from "@fullcalendar/react/interaction";
import listPlugin from "@fullcalendar/react/list";
import timeGridPlugin from "@fullcalendar/react/timegrid";
import monarchTheme from "@fullcalendar/react/themes/monarch";
import "@fullcalendar/react/skeleton.css";
import "@fullcalendar/react/themes/monarch/theme.css";
import "@fullcalendar/react/themes/monarch/palettes/blue.css";
import "./calendar.css";
import {
  errorMessage,
  fieldsOf,
  listEvents,
  updateEvent,
  type CalendarEvent,
  type User,
} from "@/api/client";
import { SegmentedControl, type SegmentedOption } from "@/components/SegmentedControl";
import { Button } from "@/components/ui/button";
import { defaultEventColor } from "@/lib/colors";
import {
  defaultTimes,
  fieldsFromTimes,
  timesFromRange,
  toPlainDate,
  toUtc,
  utcToDate,
  type EventTimes,
} from "@/lib/times";
import { UserMenu, type PageLinks } from "@/app/UserMenu";
import { useColorScheme } from "@/lib/useColorScheme";
import { type Anchor, elementAnchor, pointAnchor, untitled } from "./anchors";
import { EventDetailsPopover, QuickCreatePopover } from "./CalendarPopovers";
import { EventDialog, type EventDialogTarget } from "./EventDialog";
import { MiniMonth } from "./MiniMonth";
import {
  calendarViews,
  readAddress,
  viewFromCalendar,
  viewLabels,
  writeAddress,
  type View,
} from "./views";

const viewOptions: SegmentedOption<View>[] = (Object.keys(viewLabels) as View[]).map((v) => ({
  value: v,
  label: viewLabels[v],
}));

const plugins = [monarchTheme, dayGridPlugin, timeGridPlugin, listPlugin, interactionPlugin];
const customViews = {
  list30: {
    type: "list",
    duration: { days: 30 },
    titleFormat: { month: "short", day: "numeric" } as const,
  },
};

function renderEventContent(info: EventDisplayInfo) {
  if (info.view.type !== calendarViews.list) return true;
  return (
    <div className="min-w-0">
      <div className="text-xs text-muted-foreground">{info.timeText || "All day"}</div>
      <div className="font-medium break-words whitespace-normal">{info.event.title}</div>
    </div>
  );
}

function toEventInput(event: CalendarEvent): EventInput {
  return {
    id: String(event.id),
    title: event.title || untitled,
    allDay: event.allDay,
    start: event.allDay ? utcToDate(event.startAt) : event.startAt,
    end: event.allDay ? utcToDate(event.endAt) : event.endAt,
    color: defaultEventColor,
    contrastColor: "#ffffff",
    extendedProps: { event },
  };
}

function isNarrowScreen(): boolean {
  return window.matchMedia("(max-width: 639px)").matches;
}

type Popup =
  | { kind: "create"; times: EventTimes; anchor: Anchor }
  | { kind: "details"; event: CalendarEvent; anchor: Anchor };

type Problem = { kind: "load" | "save"; message: string };

interface CalendarPageProps {
  user: User;
  pages: PageLinks;
  onSignOut: () => void;
  onFamilyCode: () => void;
}

export default function CalendarPage({ user, pages, onSignOut, onFamilyCode }: CalendarPageProps) {
  const [initial] = useState(readAddress);
  const controller = useCalendarController();
  const calendarRef = useRef<CalendarRef>(null);
  const colorScheme = useColorScheme();

  const [shown, setShown] = useState({
    view: initial.view,
    date: initial.date,
    title: "",
    visibleStart: initial.date,
    visibleEnd: initial.date,
  });
  const [popup, setPopup] = useState<Popup | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [dialogTarget, setDialogTarget] = useState<EventDialogTarget>();
  const [problem, setProblem] = useState<Problem | null>(null);

  const fetchEvents = useCallback(async (info: EventSourceFuncInfo) => {
    const events = await listEvents(toUtc(info.start), toUtc(info.end));
    setProblem((p) => (p?.kind === "load" ? null : p));
    return events.map(toEventInput);
  }, []);

  const refetch = useCallback(() => calendarRef.current?.getApi().refetchEvents(), []);

  function handleDatesSet(info: DatesSetInfo) {
    const view = viewFromCalendar(info.view.type);
    const current = controller.getDate();
    const date = toPlainDate(current ?? info.view.currentStart);
    setShown({
      view,
      date,
      title: info.view.title,
      visibleStart: toPlainDate(info.view.currentStart),
      visibleEnd: toPlainDate(info.view.currentEnd),
    });
    writeAddress(view, date);
  }

  function closePopup() {
    setPopup(null);
    calendarRef.current?.getApi().unselect();
  }

  function openDialog(target: EventDialogTarget) {
    closePopup();
    setDialogTarget(target);
    setDialogOpen(true);
  }

  function handleSelect(info: DateSelectInfo) {
    const { jsEvent } = info;
    const times = timesFromRange(info.start, info.end, info.allDay);
    if (isNarrowScreen()) {
      openDialog({ kind: "new", title: "", times });
      return;
    }
    const anchor = jsEvent
      ? pointAnchor(jsEvent.clientX, jsEvent.clientY)
      : pointAnchor(window.innerWidth / 2, window.innerHeight / 3);
    setPopup({ kind: "create", times, anchor });
  }

  function handleEventClick(info: EventClickInfo) {
    info.jsEvent.preventDefault();
    setPopup({
      kind: "details",
      event: info.event.extendedProps.event as CalendarEvent,
      anchor: elementAnchor(info.el),
    });
  }

  async function handleEventChange(info: EventChangeInfo) {
    const stored = info.event.extendedProps.event as CalendarEvent;
    const { start, end, allDay } = info.event;
    if (!start) {
      info.revert();
      return;
    }
    try {
      await updateEvent(stored.id, {
        ...fieldsOf(stored),
        ...fieldsFromTimes(timesFromRange(start, end, allDay)),
      });
      refetch();
    } catch (err) {
      info.revert();
      setProblem({
        kind: "save",
        message: `Couldn't move the event: ${errorMessage(err)}`,
      });
    }
  }

  const newEvent = () => openDialog({ kind: "new", title: "", times: defaultTimes(shown.date) });

  return (
    <div className="flex h-full">
      <aside className="hidden w-60 shrink-0 flex-col gap-6 border-r p-4 md:flex">
        <Button size="lg" className="h-11 w-fit rounded-xl pr-4 pl-3 text-sm" onClick={newEvent}>
          <Plus className="size-5" />
          New event
        </Button>
        <MiniMonth
          date={shown.date}
          visibleStart={shown.visibleStart}
          visibleEnd={shown.visibleEnd}
          onSelect={(date) => controller.gotoDate(date)}
        />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex flex-wrap items-center gap-2 border-b px-3 py-2 sm:px-4 sm:py-3">
          <Button variant="outline" onClick={() => controller.today()}>
            Today
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Previous"
            onClick={() => controller.prev()}
          >
            <ChevronLeft />
          </Button>
          <Button variant="ghost" size="icon" aria-label="Next" onClick={() => controller.next()}>
            <ChevronRight />
          </Button>
          <h1
            className="mr-auto ml-1 min-w-0 flex-1 truncate text-base font-medium sm:text-xl"
            aria-live="polite"
          >
            {shown.title}
          </h1>
          <SegmentedControl
            label="Calendar view"
            options={viewOptions}
            value={shown.view}
            onChange={(view) => controller.changeView(calendarViews[view])}
            className="order-last w-full sm:order-none sm:w-auto"
          />
          <Button aria-label="New event" className="md:hidden" onClick={newEvent}>
            <Plus />
            <span className="hidden sm:inline">New event</span>
          </Button>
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
            <span className="mr-auto">{problem.message}</span>
            {problem.kind === "load" && (
              <Button variant="ghost" size="sm" onClick={refetch}>
                <RotateCw />
                Retry
              </Button>
            )}
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="Dismiss"
              onClick={() => setProblem(null)}
            >
              <X />
            </Button>
          </div>
        )}

        <div className="min-h-0 flex-1">
          <FullCalendar
            ref={calendarRef}
            controller={controller}
            plugins={plugins}
            views={customViews}
            initialView={calendarViews[initial.view]}
            initialDate={initial.date}
            height="100%"
            borderless
            colorScheme={colorScheme}
            nowIndicator
            navLinks
            dayMaxEvents
            scrollTime="06:30:00"
            selectable
            selectMirror
            editable
            longPressDelay={350}
            events={fetchEvents}
            eventContent={renderEventContent}
            eventSourceFailure={(err: unknown) =>
              setProblem({
                kind: "load",
                message: `Couldn't load events: ${errorMessage(err)}`,
              })
            }
            datesSet={handleDatesSet}
            select={handleSelect}
            eventClick={handleEventClick}
            eventDrop={handleEventChange}
            eventResize={handleEventChange}
          />
        </div>
      </div>

      {popup?.kind === "create" && (
        <QuickCreatePopover
          key={JSON.stringify(popup.times)}
          times={popup.times}
          anchor={popup.anchor}
          onClose={closePopup}
          onSaved={refetch}
          onMoreOptions={(title) => openDialog({ kind: "new", title, times: popup.times })}
        />
      )}
      {popup?.kind === "details" && (
        <EventDetailsPopover
          key={popup.event.id}
          event={popup.event}
          anchor={popup.anchor}
          onClose={closePopup}
          onEdit={() => openDialog({ kind: "edit", event: popup.event })}
          onDeleted={refetch}
        />
      )}

      <EventDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        target={dialogTarget}
        onChanged={refetch}
      />
    </div>
  );
}
