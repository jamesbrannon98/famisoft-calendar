import { lazy, Suspense, useCallback, useEffect, useState } from "react";
import { errorMessage, getMe, logout, onSignedOut, type User } from "@/api/client";
import { usePage } from "@/app/pages";
import { Sidebar } from "@/app/Sidebar";
import CalendarPage from "@/calendar/CalendarPage";
import { FamilyCodeDialog } from "@/calendar/FamilyCodeDialog";
import { Button } from "@/components/ui/button";
import { SignInPage } from "@/SignInPage";

const TasksPage = lazy(() => import("@/tasks/TasksPage"));

type Session =
  | { kind: "checking" }
  | { kind: "signed-out" }
  | { kind: "signed-in"; user: User }
  | { kind: "error"; message: string };

export default function App() {
  const [session, setSession] = useState<Session>({ kind: "checking" });
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [familyCodeOpen, setFamilyCodeOpen] = useState(false);
  const [page, navigate] = usePage();

  const check = useCallback(() => {
    getMe().then(
      (user) => setSession(user ? { kind: "signed-in", user } : { kind: "signed-out" }),
      (err: unknown) => setSession({ kind: "error", message: errorMessage(err) }),
    );
  }, []);

  useEffect(check, [check]);

  function retry() {
    setSession({ kind: "checking" });
    check();
  }
  useEffect(() => onSignedOut(() => setSession({ kind: "signed-out" })), []);

  async function signOut() {
    try {
      await logout();
    } finally {
      setSession({ kind: "signed-out" });
    }
  }

  switch (session.kind) {
    case "checking":
      return null;
    case "signed-out":
      return <SignInPage onSignedIn={(user) => setSession({ kind: "signed-in", user })} />;
    case "error":
      return (
        <main className="flex h-full flex-col items-center justify-center gap-3 p-4 text-center">
          <p className="text-sm text-destructive">{session.message}</p>
          <Button variant="outline" onClick={retry}>
            Try again
          </Button>
        </main>
      );
    case "signed-in":
      return (
        <div className="flex h-full overflow-hidden">
          <Sidebar
            user={session.user}
            page={page}
            onNavigate={navigate}
            collapsed={sidebarCollapsed}
            onToggleCollapsed={() => setSidebarCollapsed((c) => !c)}
            onFamilyCode={() => setFamilyCodeOpen(true)}
            onSignOut={signOut}
          />
          <main className="min-w-0 flex-1">
            {page === "tasks" ? (
              <Suspense fallback={null}>
                <TasksPage
                  user={session.user}
                  pages={{ current: page, onNavigate: navigate }}
                  onSignOut={signOut}
                  onFamilyCode={() => setFamilyCodeOpen(true)}
                />
              </Suspense>
            ) : (
              <CalendarPage
                user={session.user}
                pages={{ current: page, onNavigate: navigate }}
                onSignOut={signOut}
                onFamilyCode={() => setFamilyCodeOpen(true)}
              />
            )}
          </main>
          {session.user.isAdmin && (
            <FamilyCodeDialog open={familyCodeOpen} onOpenChange={setFamilyCodeOpen} />
          )}
        </div>
      );
  }
}
