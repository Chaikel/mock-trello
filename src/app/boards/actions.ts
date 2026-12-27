"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import type { BoardColor, Change, SharedRole } from "@/lib/board-model";
import * as boards from "@/lib/boards";
import * as sharing from "@/lib/sharing";

// Anyone can call these directly. The checks are in lib/boards.ts and lib/sharing.ts.

function describe(error: unknown) {
  if (error instanceof boards.BoardError) return error.message;
  console.error(error);
  return "Something went wrong on our side, so that wasn't saved. Try again.";
}

/** Does the work and refreshes the page. Returns a message if it failed. */
async function attempt(work: () => Promise<unknown>) {
  let error: string | null = null;
  try {
    await work();
  } catch (e) {
    error = describe(e);
  }
  refresh();
  return error;
}

// Each of these returns a message if it couldn't be saved.

export async function saveChange(boardId: string, change: Change) {
  return attempt(() => boards.saveChange(boardId, change));
}

export async function sendInvite(boardId: string, input: { email: string; role: SharedRole }) {
  return attempt(() => sharing.sendInvite(boardId, input));
}

export async function cancelInvite(boardId: string, inviteId: string) {
  return attempt(() => sharing.cancelInvite(boardId, inviteId));
}

export async function acceptInvite(inviteId: string) {
  return attempt(() => sharing.acceptInvite(inviteId));
}

export async function declineInvite(inviteId: string) {
  return attempt(() => sharing.declineInvite(inviteId));
}

export async function changeRole(boardId: string, memberId: string, role: SharedRole) {
  return attempt(() => sharing.changeRole(boardId, memberId, role));
}

export async function removeMember(boardId: string, memberId: string) {
  return attempt(() => sharing.removeMember(boardId, memberId));
}

export async function leaveBoard(boardId: string) {
  try {
    await sharing.leaveBoard(boardId);
  } catch (error) {
    return describe(error);
  }
  redirect("/");
}

export async function createBoard(input: { title: string; color: BoardColor }) {
  let id: string;
  try {
    id = await boards.createBoard(input);
  } catch (error) {
    return describe(error);
  }
  redirect(`/boards/${id}`);
}

export async function deleteBoard(boardId: string) {
  try {
    await boards.deleteBoard(boardId);
  } catch (error) {
    return describe(error);
  }
  redirect("/");
}
