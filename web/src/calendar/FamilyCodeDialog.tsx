import { useEffect, useState } from "react";
import { Check, Copy } from "lucide-react";
import {
  deleteFamilyCode,
  errorMessage,
  getFamilyCode,
  newFamilyCode,
  type FamilyCode,
} from "@/api/client";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

const madeOn = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });

interface FamilyCodeDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function FamilyCodeDialog({ open, onOpenChange }: FamilyCodeDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        {open && <FamilyCodePanel />}
      </DialogContent>
    </Dialog>
  );
}

function FamilyCodePanel() {
  const [status, setStatus] = useState<FamilyCode | null>(null);
  const [shownCode, setShownCode] = useState<string | null>(null);
  const [confirmingReplace, setConfirmingReplace] = useState(false);
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getFamilyCode().then(setStatus, (err: unknown) => setError(errorMessage(err)));
  }, []);

  async function makeCode() {
    setBusy(true);
    setError(null);
    try {
      const made = await newFamilyCode();
      setStatus(made);
      setShownCode(made.code ?? null);
      setConfirmingReplace(false);
      setCopied(false);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function turnOff() {
    setBusy(true);
    setError(null);
    try {
      await deleteFamilyCode();
      setStatus({ active: false });
      setShownCode(null);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function copy() {
    if (!shownCode) return;
    try {
      await navigator.clipboard.writeText(shownCode);
      setCopied(true);
    } catch {
      setError("Couldn't copy. Select the code and copy it instead.");
    }
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>Family code</DialogTitle>
        <DialogDescription>
          Anyone with the code can create an account from the sign-in page. Share it only with
          family, in person or by message.
        </DialogDescription>
      </DialogHeader>

      {shownCode ? (
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-2 rounded-lg border bg-muted/50 p-3">
            <code className="flex-1 font-mono text-lg tracking-wider select-all">{shownCode}</code>
            <Button variant="ghost" size="icon-sm" aria-label="Copy the code" onClick={copy}>
              {copied ? <Check /> : <Copy />}
            </Button>
          </div>
          <p className="text-sm text-muted-foreground">
            This is the only time the code is shown. To share it again later, make a new one.
          </p>
        </div>
      ) : status === null ? (
        !error && <p className="text-sm text-muted-foreground">Loading…</p>
      ) : status.active ? (
        <p className="text-sm">
          Account creation is <strong>on</strong>, with a code made{" "}
          {status.createdAt ? madeOn.format(new Date(status.createdAt)) : "earlier"}. It can't be
          shown again; make a new one to share.
        </p>
      ) : (
        <p className="text-sm">
          Account creation is <strong>off</strong>. Make a code to let someone join.
        </p>
      )}

      {confirmingReplace && (
        <p className="text-sm">
          Make a new code? The current one stops working; accounts already created aren't affected.
        </p>
      )}

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}

      <DialogFooter>
        {status?.active && !confirmingReplace && (
          <Button variant="ghost" onClick={turnOff} disabled={busy}>
            Turn off account creation
          </Button>
        )}
        {confirmingReplace ? (
          <>
            <Button variant="ghost" onClick={() => setConfirmingReplace(false)} disabled={busy}>
              Keep the current code
            </Button>
            <Button onClick={makeCode} disabled={busy}>
              Make a new code
            </Button>
          </>
        ) : (
          <Button
            onClick={() => (status?.active ? setConfirmingReplace(true) : makeCode())}
            disabled={busy || status === null}
          >
            {status?.active ? "Make a new code" : "Make a code"}
          </Button>
        )}
      </DialogFooter>
    </>
  );
}
