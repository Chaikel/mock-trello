"use client";

import Link from "next/link";
import { useState, type FormEvent, type ReactNode } from "react";
import { PasswordField } from "@/components/password-field";
import { Button, Field, FormError, textLink } from "@/components/ui";
import { authClient, describeError, NETWORK_ERROR } from "@/lib/auth-client";
import { MAX_PASSWORD_LENGTH, MIN_PASSWORD_LENGTH } from "@/lib/password";

export function SignUpForm() {
  const [error, setError] = useState<ReactNode>(null);
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const email = String(data.get("email")).trim();
    setError(null);
    setPending(true);
    try {
      const result = await authClient.signUp.email({
        email,
        password: String(data.get("password")),
        // The library requires a name, and we don't ask for one yet.
        name: email.split("@")[0],
      });
      if (!result.error) {
        // A full page load, so the typed password isn't kept in a hidden page.
        window.location.replace("/");
        return;
      }
      if (result.error.code?.startsWith("USER_ALREADY_EXISTS")) {
        setError(
          <>
            That email already has an account.{" "}
            <Link href="/login" className="underline underline-offset-4">
              Log in instead
            </Link>
          </>,
        );
      } else if (["INVALID_EMAIL", "VALIDATION_ERROR"].includes(result.error.code ?? "")) {
        // The form requires both fields, so only the email's format can fail validation.
        setError("Enter a valid email address.");
      } else {
        setError(describeError(result.error, "Couldn't create your account. Try again."));
      }
    } catch {
      setError(NETWORK_ERROR);
    }
    setPending(false);
  }

  // method="post" keeps the password out of the URL if JavaScript hasn't loaded.
  return (
    <form method="post" onSubmit={submit} className="space-y-6">
      <Field label="Email" name="email" type="email" autoComplete="username" autoFocus />
      <PasswordField
        label="Password"
        name="password"
        autoComplete="new-password"
        minLength={MIN_PASSWORD_LENGTH}
        maxLength={MAX_PASSWORD_LENGTH}
        hint={`At least ${MIN_PASSWORD_LENGTH} characters.`}
      />
      <FormError message={error} />
      <Button type="submit" disabled={pending}>
        {pending ? "Signing up…" : "Sign up"}
      </Button>
      <p className="text-center text-sm">
        Already have an account?{" "}
        <Link href="/login" className={textLink}>
          Log in
        </Link>
      </p>
    </form>
  );
}
