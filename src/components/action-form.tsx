"use client";

import { useActionState } from "react";
import type { ActionState } from "@/lib/action-state";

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
    <form action={formAction} className="space-y-3">
      {children}
      <button
        type="submit"
        disabled={pending}
        className={`w-full rounded-lg px-3 py-2.5 font-medium text-white disabled:opacity-60 ${
          danger ? "bg-red-700" : "bg-emerald-700"
        }`}
      >
        {pending ? pendingLabel : submitLabel}
      </button>
      {state?.error && (
        <p role="alert" className="text-sm text-red-600">
          {state.error}
        </p>
      )}
      {state?.ok && (
        <p role="status" className="text-sm text-emerald-700">
          {state.ok}
        </p>
      )}
    </form>
  );
}
