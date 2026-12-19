export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

export function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, {
      method,
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, "Can't reach the calendar server.");
  }

  if (!res.ok) {
    let message = `${res.status} ${res.statusText}`;
    try {
      const data: unknown = await res.json();
      if (data && typeof data === "object" && "error" in data && typeof data.error === "string") {
        message = data.error;
      }
    } catch {
      // Not JSON: keep the status text.
    }
    throw new ApiError(res.status, message);
  }

  if (res.status === 204) {
    return undefined as T;
  }
  return (await res.json()) as T;
}

export interface Health {
  status: string;
  schemaVersion: number;
}

export function getHealth(): Promise<Health> {
  return request<Health>("GET", "/api/health");
}

export interface CalendarEvent {
  id: number;
  title: string;
  allDay: boolean;
  startAt: string;
  endAt: string;
  timeZone: string;
  location: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export type EventFields = Omit<CalendarEvent, "id" | "createdAt" | "updatedAt">;

export async function listEvents(start: string, end: string): Promise<CalendarEvent[]> {
  const query = new URLSearchParams({ start, end });
  const { events } = await request<{ events: CalendarEvent[] }>("GET", `/api/events?${query}`);
  return events;
}

export function createEvent(fields: EventFields): Promise<CalendarEvent> {
  return request<CalendarEvent>("POST", "/api/events", fields);
}

export function updateEvent(id: number, fields: EventFields): Promise<CalendarEvent> {
  return request<CalendarEvent>("PUT", `/api/events/${id}`, fields);
}

export function deleteEvent(id: number): Promise<void> {
  return request<void>("DELETE", `/api/events/${id}`);
}

export function fieldsOf(event: CalendarEvent): EventFields {
  const { id: _id, createdAt: _createdAt, updatedAt: _updatedAt, ...fields } = event;
  return fields;
}
