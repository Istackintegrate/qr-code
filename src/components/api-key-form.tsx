"use client";

import { useActionState } from "react";
import { createApiKey } from "@/app/actions";

export function ApiKeyForm() {
  const [state, action, pending] = useActionState(createApiKey, { key: "" });
  return (
    <div className="card mb-4">
      <form action={action} className="flex flex-wrap gap-2">
        <input name="name" className="input max-w-xs" placeholder="Key name" aria-label="Key name" />
        <button className="btn" disabled={pending}>Create key</button>
      </form>
      {state.key && (
        <p className="mt-3 text-sm">
          Copy this now. It is not shown again.
          <code className="mt-1 block rounded-lg bg-ink p-3 break-all text-white">{state.key}</code>
        </p>
      )}
      <p className="muted mt-2">Up to 5 active keys.</p>
    </div>
  );
}
