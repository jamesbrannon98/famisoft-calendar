import { useState, type FormEvent, type ReactNode } from "react";
import { errorMessage, login, signup, type User } from "@/api/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Mode = "sign-in" | "create";

export function SignInPage({ onSignedIn }: { onSignedIn: (user: User) => void }) {
  const [mode, setMode] = useState<Mode>("sign-in");
  const [familyCode, setFamilyCode] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const creating = mode === "create";

  function switchTo(next: Mode) {
    setMode(next);
    setError(null);
    setPassword("");
    setConfirm("");
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (creating && password !== confirm) {
      setError("The passwords don't match.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const user = creating
        ? await signup({ familyCode, username, password })
        : await login(username, password);
      onSignedIn(user);
    } catch (err) {
      setError(errorMessage(err));
      setPassword("");
      setConfirm("");
      setBusy(false);
    }
  }

  return (
    <main className="flex h-full items-center justify-center overflow-y-auto p-4">
      <form onSubmit={handleSubmit} className="flex w-full max-w-xs flex-col gap-4">
        <div className="flex items-center gap-3">
          <img src="/favicon.svg" alt="" className="size-9" />
          <h1 className="text-xl font-medium">Family Calendar</h1>
        </div>
        <p className="-mt-2 text-sm text-muted-foreground">
          {creating
            ? "Create your account with the family code from the calendar's admin."
            : "Sign in to see and edit the family calendar."}
        </p>

        {creating && (
          <Field label="Family code" htmlFor="family-code">
            <Input
              id="family-code"
              name="family-code"
              autoComplete="off"
              autoCapitalize="characters"
              autoCorrect="off"
              spellCheck={false}
              placeholder="XXXX-XXXX-XXXX"
              required
              autoFocus
              value={familyCode}
              onChange={(e) => setFamilyCode(e.target.value)}
            />
          </Field>
        )}

        <Field label="Username" htmlFor="username">
          <Input
            id="username"
            name="username"
            autoComplete="username"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            required
            autoFocus={!creating}
            value={username}
            onChange={(e) => setUsername(e.target.value)}
          />
        </Field>

        <Field label="Password" htmlFor="password">
          <Input
            id="password"
            name="password"
            type="password"
            autoComplete={creating ? "new-password" : "current-password"}
            minLength={creating ? 12 : undefined}
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          {creating && (
            <p className="text-xs text-muted-foreground">
              At least 12 characters. A few unrelated words make a good one.
            </p>
          )}
        </Field>

        {creating && (
          <Field label="Password again" htmlFor="confirm-password">
            <Input
              id="confirm-password"
              name="confirm-password"
              type="password"
              autoComplete="new-password"
              required
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
            />
          </Field>
        )}

        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}

        <Button type="submit" size="lg" disabled={busy}>
          {creating
            ? busy
              ? "Creating account…"
              : "Create account"
            : busy
              ? "Signing in…"
              : "Sign in"}
        </Button>

        <p className="text-center text-sm text-muted-foreground">
          {creating ? "Already have an account? " : "New here? "}
          <button
            type="button"
            className="font-medium text-foreground underline-offset-4 hover:underline"
            onClick={() => switchTo(creating ? "sign-in" : "create")}
          >
            {creating ? "Sign in" : "Create an account"}
          </button>
        </p>
      </form>
    </main>
  );
}

function Field({
  label,
  htmlFor,
  children,
}: {
  label: string;
  htmlFor: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
    </div>
  );
}
