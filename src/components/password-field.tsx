"use client";

import { Eye, EyeOff } from "lucide-react";
import { useId, useState } from "react";

type Props = { label: string; name: string } & Omit<React.InputHTMLAttributes<HTMLInputElement>, "type" | "name">;

/** A password box with an eye button that shows or hides what is typed. */
export function PasswordField({ label, name, id, ...props }: Props) {
  const auto = useId();
  const inputId = id ?? auto;
  const [shown, setShown] = useState(false);
  return (
    <div>
      <label htmlFor={inputId} className="label">{label}</label>
      <div className="relative">
        <input id={inputId} name={name} type={shown ? "text" : "password"} className="input pr-12" autoCapitalize="off" spellCheck={false} {...props} />
        <button
          type="button"
          onClick={() => setShown((v) => !v)}
          aria-label={shown ? "Hide password" : "Show password"}
          aria-pressed={shown}
          className="absolute inset-y-0 right-0 flex w-12 cursor-pointer items-center justify-center rounded-r-xl text-grey transition hover:text-brand"
        >
          {shown ? <EyeOff size={20} aria-hidden /> : <Eye size={20} aria-hidden />}
        </button>
      </div>
    </div>
  );
}
