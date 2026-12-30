"use client";

import { useState } from "react";
import { FormError, SmallButton } from "@/components/ui";
import { authClient, describeError, NETWORK_ERROR } from "@/lib/auth-client";

export function LogOutButton() {
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function logOut() {
    setError(null);
    setPending(true);
    try {
      const result = await authClient.signOut();
      if (!result.error) {
        window.location.replace("/login");
        return;
      }
      setError(describeError(result.error, "Couldn't log you out. Try again."));
    } catch {
      setError(NETWORK_ERROR);
    }
    setPending(false);
  }

  return (
    <div className="flex items-center gap-3">
      <FormError message={error} />
      <SmallButton look="quiet" className="-mr-4" onClick={logOut} disabled={pending}>
        {pending ? "Logging out…" : "Log out"}
      </SmallButton>
    </div>
  );
}
