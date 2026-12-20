import type { LucideIcon } from "lucide-react";
import { CalendarDays, ListTodo, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import type { User } from "@/api/client";
import { cn } from "@/lib/utils";
import type { Page } from "./pages";
import { UserMenu } from "./UserMenu";

interface SidebarProps {
  user: User;
  page: Page;
  onNavigate: (page: Page) => void;
  collapsed: boolean;
  onToggleCollapsed: () => void;
  onFamilyCode: () => void;
  onSignOut: () => void;
}

export function Sidebar({
  user,
  page,
  onNavigate,
  collapsed,
  onToggleCollapsed,
  onFamilyCode,
  onSignOut,
}: SidebarProps) {
  const ToggleIcon = collapsed ? PanelLeftOpen : PanelLeftClose;
  const toggleLabel = collapsed ? "Expand sidebar" : "Collapse sidebar";

  return (
    <aside
      className={cn(
        "hidden shrink-0 flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground md:flex",

        collapsed ? "w-16" : "w-56",
      )}
    >
      <div className="flex h-14 shrink-0 items-center border-b border-sidebar-border">
        <UserMenu
          user={user}
          onFamilyCode={onFamilyCode}
          onSignOut={onSignOut}
          side={collapsed ? "right" : "bottom"}
          className="h-full w-full px-4 text-left hover:bg-sidebar-accent/60 focus-visible:ring-sidebar-ring focus-visible:ring-inset data-[state=open]:bg-sidebar-accent"
        >
          {!collapsed && (
            <span className="min-w-0 truncate text-sm font-medium">{user.username}</span>
          )}
        </UserMenu>
      </div>

      <nav aria-label="Main" className="flex flex-1 flex-col gap-1 pt-3">
        <SidebarRow
          icon={CalendarDays}
          label="Calendar"
          collapsed={collapsed}
          active={page === "calendar"}
          onClick={() => onNavigate("calendar")}
        />
        <SidebarRow
          icon={ListTodo}
          label="Tasks"
          collapsed={collapsed}
          active={page === "tasks"}
          onClick={() => onNavigate("tasks")}
        />
      </nav>

      <div className="flex flex-col gap-1 border-t border-sidebar-border py-3">
        <button
          type="button"
          onClick={onToggleCollapsed}
          aria-label={toggleLabel}
          aria-expanded={!collapsed}
          title={toggleLabel}
          className={cn(rowClass, inactiveClass)}
        >
          <ToggleIcon className="size-4 shrink-0" aria-hidden />
          {!collapsed && "Collapse"}
        </button>
      </div>
    </aside>
  );
}

const rowClass =
  "flex h-9 w-full items-center gap-3 px-6 text-left text-sm whitespace-nowrap transition-colors outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring focus-visible:ring-inset";
const activeClass = "bg-sidebar-accent font-medium text-sidebar-accent-foreground";
const inactiveClass =
  "text-sidebar-foreground/80 hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground";

interface SidebarRowProps {
  icon: LucideIcon;
  label: string;
  collapsed: boolean;
  active?: boolean;
  onClick?: () => void;
}

function SidebarRow({ icon: Icon, label, collapsed, active, onClick }: SidebarRowProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? "page" : undefined}
      aria-label={collapsed ? label : undefined}
      title={collapsed ? label : undefined}
      className={cn(rowClass, active ? activeClass : inactiveClass)}
    >
      <Icon className="size-4 shrink-0" aria-hidden />
      {!collapsed && label}
    </button>
  );
}
