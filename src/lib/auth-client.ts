import { createAuthClient } from "better-auth/react";

export const authClient = createAuthClient();

type AuthError = { status: number };

export function describeError(error: AuthError, invalidMessage: string) {
  if (error.status === 429) return "Too many attempts. Wait a minute, then try again.";
  if (error.status >= 400 && error.status < 500) return invalidMessage;
  return "Something went wrong on our side. Try again.";
}

export const NETWORK_ERROR = "Can't reach the server. Check your connection and try again.";
