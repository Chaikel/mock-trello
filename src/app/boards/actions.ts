"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import type { BoardColor, Change } from "@/lib/board-model";
import * as boards from "@/lib/boards";

// Anyone can call these directly. The checks are in lib/boards.ts.

function describe(error: unknown) {
  if (error instanceof boards.BoardError) return error.message;
  console.error(error);
  return "Something went wrong on our side, so that wasn't saved. Try again.";
}

/** Saves one change. Returns a message if it couldn't be saved. */
export async function saveChange(boardId: string, change: Change) {
  let error: string | null = null;
  try {
    await boards.saveChange(boardId, change);
  } catch (e) {
    error = describe(e);
  }
  refresh();
  return error;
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
