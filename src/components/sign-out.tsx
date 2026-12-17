"use client";

import { LogOut } from "lucide-react";
import { useRef } from "react";

/** Signing out always asks first, so a stray tap never ends the session. */
export function SignOut({ action }: { action: () => void | Promise<void> }) {
  const dialog = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button type="button" onClick={() => dialog.current?.showModal()} className="flex cursor-pointer items-center gap-2 font-medium hover:text-white">
        <LogOut size={16} aria-hidden /> Sign out
      </button>
      <dialog
        ref={dialog}
        aria-labelledby="signout-title"
        onClick={(e) => e.target === dialog.current && dialog.current.close()}
        className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-[24px] bg-white p-6 text-ink shadow-lift backdrop:bg-ink/60 backdrop:backdrop-blur-sm"
      >
        <h2 id="signout-title" className="text-xl">Sign out of QRVault?</h2>
        <p className="muted mt-2">You will need your email and password to get back in. Anything unsaved on this page will be lost.</p>
        <div className="mt-6 flex flex-wrap justify-end gap-3">
          <button type="button" autoFocus onClick={() => dialog.current?.close()} className="btn-ghost">Stay signed in</button>
          <form action={action}>
            <button className="btn">Yes, sign out</button>
          </form>
        </div>
      </dialog>
    </>
  );
}
