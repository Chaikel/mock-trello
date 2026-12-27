"use server";

import * as notifications from "@/lib/notifications";

// Anyone can call this directly. The checks are in lib/notifications.ts.

/** Returns whether it worked. The next time notifications load shows the truth either way. */
export async function markRead(read: notifications.Read) {
  try {
    await notifications.markRead(read);
    return true;
  } catch (error) {
    console.error(error);
    return false;
  }
}
