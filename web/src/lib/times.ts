import { Temporal } from "temporal-polyfill";
import type { CalendarEvent, EventFields } from "@/api/client";

export interface EventTimes {
  allDay: boolean;
  startDate: string;
  startTime: string;
  endDate: string;
  endTime: string;
}

export type TimeFields = Pick<EventFields, "allDay" | "startAt" | "endAt" | "timeZone">;

export function localTimeZone(): string {
  return Temporal.Now.timeZoneId();
}

function zoned(date: Date, tz: string): Temporal.ZonedDateTime {
  return Temporal.Instant.fromEpochMilliseconds(date.getTime()).toZonedDateTimeISO(tz);
}

function hhmm(time: Temporal.PlainTime): string {
  return time.toString({ smallestUnit: "minute" });
}

export function toPlainDate(date: Date, tz = localTimeZone()): string {
  return zoned(date, tz).toPlainDate().toString();
}

export function todayPlainDate(tz = localTimeZone()): string {
  return Temporal.Now.plainDateISO(tz).toString();
}

export function addDays(date: string, days: number): string {
  return Temporal.PlainDate.from(date).add({ days }).toString();
}

export function toUtc(date: Date): string {
  return Temporal.Instant.fromEpochMilliseconds(date.getTime()).toString({
    smallestUnit: "second",
  });
}

export function dateToUtc(date: string): string {
  return `${date}T00:00:00Z`;
}

export function utcToDate(instant: string): string {
  return Temporal.Instant.from(instant).toZonedDateTimeISO("UTC").toPlainDate().toString();
}

export function timesOf(event: CalendarEvent, tz = localTimeZone()): EventTimes {
  if (event.allDay) {
    return {
      allDay: true,
      startDate: utcToDate(event.startAt),
      startTime: "09:00",
      endDate: addDays(utcToDate(event.endAt), -1),
      endTime: "10:00",
    };
  }
  const start = Temporal.Instant.from(event.startAt).toZonedDateTimeISO(tz);
  const end = Temporal.Instant.from(event.endAt).toZonedDateTimeISO(tz);
  return {
    allDay: false,
    startDate: start.toPlainDate().toString(),
    startTime: hhmm(start.toPlainTime()),
    endDate: end.toPlainDate().toString(),
    endTime: hhmm(end.toPlainTime()),
  };
}

export function timesFromRange(
  start: Date,
  end: Date | null,
  allDay: boolean,
  tz = localTimeZone(),
): EventTimes {
  const from = zoned(start, tz);
  if (allDay) {
    const startDate = from.toPlainDate();
    let lastDay = end ? zoned(end, tz).toPlainDate().subtract({ days: 1 }) : startDate;
    if (Temporal.PlainDate.compare(lastDay, startDate) < 0) lastDay = startDate;
    return {
      allDay: true,
      startDate: startDate.toString(),
      startTime: "09:00",
      endDate: lastDay.toString(),
      endTime: "10:00",
    };
  }
  const to = end ? zoned(end, tz) : from.add({ hours: 1 });
  return {
    allDay: false,
    startDate: from.toPlainDate().toString(),
    startTime: hhmm(from.toPlainTime()),
    endDate: to.toPlainDate().toString(),
    endTime: hhmm(to.toPlainTime()),
  };
}

export function defaultTimes(date?: string, tz = localTimeZone()): EventTimes {
  const now = Temporal.Now.zonedDateTimeISO(tz);
  const today = now.toPlainDate().toString();
  const day = date ?? today;
  const hour = day === today ? Math.min(now.hour + 1, 23) : 9;
  const start = Temporal.PlainDateTime.from(`${day}T${String(hour).padStart(2, "0")}:00`);
  const end = start.add({ hours: 1 });
  return {
    allDay: false,
    startDate: day,
    startTime: hhmm(start.toPlainTime()),
    endDate: end.toPlainDate().toString(),
    endTime: hhmm(end.toPlainTime()),
  };
}

const datePattern = /^\d{4}-\d{2}-\d{2}$/;
const timePattern = /^\d{2}:\d{2}$/;

export function isComplete(times: EventTimes): boolean {
  return (
    datePattern.test(times.startDate) &&
    datePattern.test(times.endDate) &&
    (times.allDay || (timePattern.test(times.startTime) && timePattern.test(times.endTime)))
  );
}

export function isValidRange(times: EventTimes): boolean {
  if (!isComplete(times)) return false;
  if (times.allDay) return times.endDate >= times.startDate;
  return (
    Temporal.PlainDateTime.compare(
      Temporal.PlainDateTime.from(`${times.endDate}T${times.endTime}`),
      Temporal.PlainDateTime.from(`${times.startDate}T${times.startTime}`),
    ) > 0
  );
}

export function moveStart(times: EventTimes, startDate: string, startTime: string): EventTimes {
  if (times.allDay) {
    const days = Temporal.PlainDate.from(times.startDate).until(times.endDate).days;
    return {
      ...times,
      startDate,
      startTime,
      endDate: addDays(startDate, Math.max(days, 0)),
    };
  }
  const oldStart = Temporal.PlainDateTime.from(`${times.startDate}T${times.startTime}`);
  const oldEnd = Temporal.PlainDateTime.from(`${times.endDate}T${times.endTime}`);
  const length = oldStart.until(oldEnd);
  const newEnd = Temporal.PlainDateTime.from(`${startDate}T${startTime}`).add(
    length.sign > 0 ? length : { hours: 1 },
  );
  return {
    ...times,
    startDate,
    startTime,
    endDate: newEnd.toPlainDate().toString(),
    endTime: hhmm(newEnd.toPlainTime()),
  };
}

export function fieldsFromTimes(times: EventTimes, tz = localTimeZone()): TimeFields {
  if (times.allDay) {
    return {
      allDay: true,
      startAt: dateToUtc(times.startDate),
      endAt: dateToUtc(addDays(times.endDate, 1)),
      timeZone: tz,
    };
  }
  const instant = (date: string, time: string) =>
    Temporal.PlainDateTime.from(`${date}T${time}`)
      .toZonedDateTime(tz)
      .toInstant()
      .toString({ smallestUnit: "second" });
  return {
    allDay: false,
    startAt: instant(times.startDate, times.startTime),
    endAt: instant(times.endDate, times.endTime),
    timeZone: tz,
  };
}

function localDate(date: string, time = "00:00"): Date {
  const [y, m, d] = date.split("-").map(Number);
  const [h, min] = time.split(":").map(Number);
  return new Date(y, m - 1, d, h, min);
}

const dayFormat = new Intl.DateTimeFormat(undefined, {
  weekday: "long",
  month: "long",
  day: "numeric",
});
const dateRangeFormat = new Intl.DateTimeFormat(undefined, {
  month: "long",
  day: "numeric",
  year: "numeric",
});
const timeFormat = new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" });
const dateTimeFormat = new Intl.DateTimeFormat(undefined, {
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
});

export function formatTimes(times: EventTimes): string {
  if (times.allDay) {
    return times.startDate === times.endDate
      ? dayFormat.format(localDate(times.startDate))
      : dateRangeFormat.formatRange(localDate(times.startDate), localDate(times.endDate));
  }
  const start = localDate(times.startDate, times.startTime);
  const end = localDate(times.endDate, times.endTime);
  if (times.startDate === times.endDate) {
    return `${dayFormat.format(start)} · ${timeFormat.formatRange(start, end)}`;
  }
  return dateTimeFormat.formatRange(start, end);
}

const shortDate = new Intl.DateTimeFormat(undefined, {
  month: "short",
  day: "numeric",
  year: "numeric",
});

export function formatPlainDate(date: string): string {
  const [year, month, day] = date.split("-").map(Number);
  return shortDate.format(new Date(year, month - 1, day));
}
