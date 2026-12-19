// The small month in the sidebar: click a day to go to it. Copied from famisoft-desktop, with
// weeks starting on Sunday (as the main calendar does) instead of a setting.

import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Temporal } from "temporal-polyfill";
import { Button } from "@/components/ui/button";
import { todayPlainDate } from "@/lib/times";
import { cn } from "@/lib/utils";

interface MiniMonthProps {
  date: string;
  visibleStart: string;
  visibleEnd: string;
  onSelect: (date: string) => void;
}

const monthTitle = new Intl.DateTimeFormat(undefined, {
  month: "long",
  year: "numeric",
});
const weekdayLetter = new Intl.DateTimeFormat(undefined, { weekday: "narrow" });
const fullDate = new Intl.DateTimeFormat(undefined, { dateStyle: "full" });

function toJsDate(date: Temporal.PlainDate): Date {
  return new Date(date.year, date.month - 1, date.day);
}

export function MiniMonth({ date, visibleStart, visibleEnd, onSelect }: MiniMonthProps) {
  const month = Temporal.PlainDate.from(date).toPlainYearMonth();
  const [shown, setShown] = useState({ month, followed: date });
  if (shown.followed !== date) setShown({ month, followed: date });

  const first = shown.month.toPlainDate({ day: 1 });
  const lead = first.dayOfWeek % 7;
  const gridStart = first.subtract({ days: lead });
  const days = Array.from({ length: 42 }, (_, i) => gridStart.add({ days: i }));
  const today = todayPlainDate();

  return (
    <div className="text-xs select-none">
      <div className="mb-1 flex items-center justify-between">
        <span className="pl-1 text-sm font-medium">{monthTitle.format(toJsDate(first))}</span>
        <div className="flex">
          <Button
            variant="ghost"
            size="icon-xs"
            aria-label="Previous month"
            onClick={() => setShown({ ...shown, month: shown.month.subtract({ months: 1 }) })}
          >
            <ChevronLeft />
          </Button>
          <Button
            variant="ghost"
            size="icon-xs"
            aria-label="Next month"
            onClick={() => setShown({ ...shown, month: shown.month.add({ months: 1 }) })}
          >
            <ChevronRight />
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-7 text-center">
        {days.slice(0, 7).map((day) => (
          <div key={day.dayOfWeek} className="py-1 text-muted-foreground" aria-hidden="true">
            {weekdayLetter.format(toJsDate(day))}
          </div>
        ))}
        {days.map((day) => {
          const value = day.toString();
          const inMonth = day.month === first.month;
          const visible = value >= visibleStart && value < visibleEnd;
          const isToday = value === today;
          return (
            <div key={value} className={cn("py-0.5", visible && "bg-accent")}>
              <button
                type="button"
                onClick={() => onSelect(value)}
                aria-label={fullDate.format(toJsDate(day))}
                aria-current={isToday ? "date" : undefined}
                className={cn(
                  "mx-auto flex size-6 items-center justify-center rounded-full hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                  !inMonth && "text-muted-foreground",
                  isToday && "bg-primary font-medium text-primary-foreground hover:bg-primary/90",
                )}
              >
                {day.day}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
