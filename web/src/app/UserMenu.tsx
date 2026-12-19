import type { ReactNode } from "react";
import { KeyRound, LogOut } from "lucide-react";
import type { User } from "@/api/client";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

interface UserMenuProps {
  user: User;
  onFamilyCode: () => void;
  onSignOut: () => void;
  children?: ReactNode;
  className?: string;
  side?: "bottom" | "right";
}

export function UserMenu({
  user,
  onFamilyCode,
  onSignOut,
  children,
  className,
  side = "bottom",
}: UserMenuProps) {
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger
        aria-label={`Account menu for ${user.username}`}
        title={`Signed in as ${user.username}`}
        className={cn(
          "flex items-center gap-3 outline-none focus-visible:ring-2 focus-visible:ring-ring",
          className,
        )}
      >
        <UserBubble user={user} />
        {children}
      </DropdownMenuTrigger>
      <DropdownMenuContent side={side} align="start">
        <DropdownMenuLabel>Signed in as {user.username}</DropdownMenuLabel>
        {user.isAdmin && (
          <DropdownMenuItem onSelect={onFamilyCode}>
            <KeyRound />
            Family code
          </DropdownMenuItem>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={onSignOut}>
          <LogOut />
          Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function UserBubble({ user }: { user: User }) {
  return (
    <span
      aria-hidden="true"
      className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-semibold text-primary-foreground"
    >
      {user.username.charAt(0).toUpperCase()}
    </span>
  );
}
