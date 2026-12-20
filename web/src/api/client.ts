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

const signedOutListeners = new Set<() => void>();

export function onSignedOut(listener: () => void): () => void {
  signedOutListeners.add(listener);
  return () => signedOutListeners.delete(listener);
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
    if (res.status === 401 && path !== "/api/login" && path !== "/api/signup") {
      signedOutListeners.forEach((listener) => listener());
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

export interface User {
  id: number;
  username: string;
  isAdmin: boolean;
}

export interface SignupFields {
  familyCode: string;
  username: string;
  password: string;
}

export async function signup(fields: SignupFields): Promise<User> {
  const { user } = await request<{ user: User }>("POST", "/api/signup", fields);
  return user;
}

export interface FamilyCode {
  active: boolean;
  createdAt?: string;
  code?: string;
}

export function getFamilyCode(): Promise<FamilyCode> {
  return request<FamilyCode>("GET", "/api/family-code");
}

export function newFamilyCode(): Promise<FamilyCode> {
  return request<FamilyCode>("POST", "/api/family-code");
}

export function deleteFamilyCode(): Promise<void> {
  return request<void>("DELETE", "/api/family-code");
}

export async function login(username: string, password: string): Promise<User> {
  const { user } = await request<{ user: User }>("POST", "/api/login", { username, password });
  return user;
}

export function logout(): Promise<void> {
  return request<void>("POST", "/api/logout");
}

export async function getMe(): Promise<User | null> {
  try {
    const { user } = await request<{ user: User }>("GET", "/api/me");
    return user;
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) return null;
    throw err;
  }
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
  createdBy?: string;
  updatedBy?: string;
  createdAt: string;
  updatedAt: string;
}

export type EventFields = Omit<
  CalendarEvent,
  "id" | "createdBy" | "updatedBy" | "createdAt" | "updatedAt"
>;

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
  const {
    id: _id,
    createdBy: _createdBy,
    updatedBy: _updatedBy,
    createdAt: _createdAt,
    updatedAt: _updatedAt,
    ...fields
  } = event;
  return fields;
}

export const taskStatuses = ["toDo", "inProgress", "done"] as const;
export type TaskStatus = (typeof taskStatuses)[number];

export interface Task {
  id: number;
  title: string;
  notes: string;
  dueDate: string;
  status: TaskStatus;
  sortOrder: number;
  completedAt?: string;
  createdBy?: string;
  updatedBy?: string;
  createdAt: string;
  updatedAt: string;
}

export type TaskFields = Pick<Task, "title" | "notes" | "dueDate">;

export async function listTasks(): Promise<Task[]> {
  const { tasks } = await request<{ tasks: Task[] }>("GET", "/api/tasks");
  return tasks;
}

export function createTask(fields: TaskFields, status: TaskStatus): Promise<Task> {
  return request<Task>("POST", "/api/tasks", { ...fields, status });
}

export function updateTask(id: number, fields: TaskFields): Promise<Task> {
  return request<Task>("PUT", `/api/tasks/${id}`, fields);
}

export function moveTask(id: number, status: TaskStatus, order: number[]): Promise<Task> {
  return request<Task>("POST", `/api/tasks/${id}/move`, { status, order });
}

export function deleteTask(id: number): Promise<void> {
  return request<void>("DELETE", `/api/tasks/${id}`);
}

export function clearDoneTasks(): Promise<void> {
  return request<void>("DELETE", "/api/tasks/done");
}
