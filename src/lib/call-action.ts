import { NETWORK_ERROR } from "@/lib/auth-client";

/** Waits for a server action, and turns a lost connection into a message. */
export async function call(action: Promise<string | null>) {
  try {
    return await action;
  } catch (error) {
    if (error instanceof TypeError) return NETWORK_ERROR;
    throw error;
  }
}
