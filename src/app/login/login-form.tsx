"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { Button, Field, FormError, textLink } from "@/components/ui";
import { authClient, describeError, NETWORK_ERROR } from "@/lib/auth-client";

export function LoginForm() {
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setError(null);
    setPending(true);
    try {
      const result = await authClient.signIn.email({
        email: String(data.get("email")).trim(),
        password: String(data.get("password")),
      });
      if (!result.error) {
        // A full page load, so the typed password isn't kept in a hidden page.
        window.location.replace("/");
        return;
      }
      setError(describeError(result.error, "That email and password don't match."));
    } catch {
      setError(NETWORK_ERROR);
    }
    setPending(false);
  }

  // method="post" keeps the password out of the URL if JavaScript hasn't loaded.
  return (
    <form method="post" onSubmit={submit} className="space-y-6">
      <Field label="Email" name="email" type="email" autoComplete="username" autoFocus />
      <Field label="Password" name="password" type="password" autoComplete="current-password" />
      <FormError message={error} />
      <Button type="submit" disabled={pending}>
        {pending ? "Logging in…" : "Log in"}
      </Button>
      <p className="text-center text-sm">
        <Link href="/forgot-password" className={textLink}>
          Forgot password?
        </Link>
      </p>
      <p className="text-center text-sm">
        New here?{" "}
        <Link href="/signup" className={textLink}>
          Sign up
        </Link>
      </p>
    </form>
  );
}
