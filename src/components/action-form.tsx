"use client";

import { useActionState } from "react";
import type { ActionState } from "@/lib/action-state";
import { Icon } from "./icons";
import { btnDanger, btnPrimary } from "./ui";

type Props = {
  action: (prev: ActionState, fd: FormData) => Promise<ActionState>;
  submitLabel: string;
  pendingLabel?: string;
  danger?: boolean;
  children: React.ReactNode;
};

/** Form yang memanggil Server Action dan menampilkan pesan hasilnya. */
export function ActionForm({
  action,
  submitLabel,
  pendingLabel = "Menyimpan…",
  danger = false,
  children,
}: Props) {
  const [state, formAction, pending] = useActionState(action, null);

  return (
    <form action={formAction} className="space-y-4">
      {children}
      <button
        type="submit"
        disabled={pending}
        className={`w-full ${danger ? btnDanger : btnPrimary}`}
      >
        {pending ? pendingLabel : submitLabel}
      </button>
      {state?.error && (
        <p
          role="alert"
          className="rounded-xl border border-danger/30 bg-danger-soft px-3 py-2 text-sm text-danger"
        >
          {state.error}
        </p>
      )}
      {state?.ok && (
        <p
          role="status"
          className="flex items-center gap-2 rounded-xl border border-primary/25 bg-primary-soft px-3 py-2 text-sm text-primary"
        >
          <Icon name="check" className="size-4" />
          {state.ok}
        </p>
      )}
    </form>
  );
}
