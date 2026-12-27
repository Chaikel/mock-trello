"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { Button, Field, FormError, textLink } from "@/components/ui";
import { authClient, describeError, NETWORK_ERROR } from "@/lib/auth-client";
import { MAX_PASSWORD_LENGTH, MIN_PASSWORD_LENGTH } from "@/lib/password";

export function ResetPasswordForm({ token }: { token: string }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [done, setDone] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const newPassword = String(new FormData(event.currentTarget).get("new-password"));
    setError(null);
    setPending(true);
    try {
      const result = await authClient.resetPassword({ newPassword, token });
      if (result.error) {
        setError(
          describeError(
            result.error,
            "This reset link has expired or was already used. Request a new one.",
          ),
        );
      } else {
        setDone(true);
      }
    } catch {
      setError(NETWORK_ERROR);
    }
    setPending(false);
  }

  if (done) {
    return (
      <p role="status" className="leading-relaxed">
        Your password has been changed.{" "}
        <Link href="/login" className={textLink}>
          Log in
        </Link>
      </p>
    );
  }

  return (
    <div className="space-y-6">
      <form method="post" onSubmit={submit} className="space-y-6">
        <Field
          label="New password"
          name="new-password"
          type="password"
          autoComplete="new-password"
          minLength={MIN_PASSWORD_LENGTH}
          maxLength={MAX_PASSWORD_LENGTH}
          hint={`At least ${MIN_PASSWORD_LENGTH} characters.`}
          autoFocus
        />
        <FormError message={error} />
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save new password"}
        </Button>
      </form>
      <p className="text-center text-sm">
        <Link href="/forgot-password" className={textLink}>
          Get a new link
        </Link>
      </p>
    </div>
  );
}
