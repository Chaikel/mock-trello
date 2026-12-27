"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { Button, Field, FormError, textLink } from "@/components/ui";
import { authClient, describeError, NETWORK_ERROR } from "@/lib/auth-client";

export function ForgotPasswordForm() {
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const email = String(new FormData(event.currentTarget).get("email")).trim();
    setError(null);
    setPending(true);
    try {
      const result = await authClient.requestPasswordReset({
        email,
        redirectTo: "/reset-password",
      });
      if (result.error) setError(describeError(result.error, "Enter a valid email address."));
      else setSentTo(email);
    } catch {
      setError(NETWORK_ERROR);
    }
    setPending(false);
  }

  return (
    <div className="space-y-6">
      {sentTo ? (
        <p role="status" className="leading-relaxed">
          If <strong className="font-semibold break-words">{sentTo}</strong> has an account,
          we&apos;ve sent a link to reset the password. It works once and expires in 1 hour.
        </p>
      ) : (
        <form method="post" onSubmit={submit} className="space-y-6">
          <Field
            label="Email"
            name="email"
            type="email"
            autoComplete="username"
            hint="We'll send you a link to choose a new password."
            autoFocus
          />
          <FormError message={error} />
          <Button type="submit" disabled={pending}>
            {pending ? "Sending…" : "Send reset link"}
          </Button>
        </form>
      )}
      <p className="text-center text-sm">
        <Link href="/login" className={textLink}>
          Back to log in
        </Link>
      </p>
    </div>
  );
}
