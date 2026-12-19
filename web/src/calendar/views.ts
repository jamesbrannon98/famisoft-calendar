import { todayPlainDate } from "@/lib/times";

export type View = "month" | "week" | "day" | "list";

export const viewLabels: Record<View, string> = {
  month: "Month",
  week: "Week",
  day: "Day",
  list: "List",
};

export const calendarViews: Record<View, string> = {
  month: "dayGridMonth",
  week: "timeGridWeek",
  day: "timeGridDay",
  list: "list30",
};

const views = Object.keys(calendarViews) as View[];

export function viewFromCalendar(type: string): View {
  return views.find((v) => calendarViews[v] === type) ?? "week";
}

export function defaultView(): View {
  return window.matchMedia("(max-width: 639px)").matches ? "list" : "week";
}

export function readAddress(): { view: View; date: string } {
  const params = new URLSearchParams(window.location.search);
  const view = params.get("view") as View | null;
  const date = params.get("date");
  return {
    view: view && views.includes(view) ? view : defaultView(),
    date: date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : todayPlainDate(),
  };
}

export function writeAddress(view: View, date: string): void {
  const params = new URLSearchParams(window.location.search);
  if (params.get("view") === view && params.get("date") === date) return;
  params.set("view", view);
  params.set("date", date);
  window.history.replaceState(null, "", `${window.location.pathname}?${params}`);
}
