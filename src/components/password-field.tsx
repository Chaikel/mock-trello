"use client";

import { useState, type ComponentProps } from "react";
import { Field } from "@/components/ui";

type PasswordFieldProps = Omit<ComponentProps<typeof Field>, "type" | "action">;

export function PasswordField(props: PasswordFieldProps) {
  const [visible, setVisible] = useState(false);

  return (
    <Field
      {...props}
      type={visible ? "text" : "password"}
      autoCapitalize="none"
      spellCheck={false}
      action={
        <button
          type="button"
          aria-label={visible ? "Hide password" : "Show password"}
          onClick={() => setVisible(!visible)}
          className="absolute inset-y-0 right-0 w-16 rounded-control text-sm font-medium text-muted hover:text-ink"
        >
          {visible ? "Hide" : "Show"}
        </button>
      }
    />
  );
}
