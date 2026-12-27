import "server-only";
import { headers } from "next/headers";
import { cache } from "react";
import { auth } from "@/lib/auth";
import {
  BOARD_COLORS,
  insertAt,
  MAX_CARD_TITLE,
  MAX_DESCRIPTION,
  MAX_NAME,
  type Board,
  type BoardColor,
  type Change,
  type Role,
  type SharedRole,
} from "@/lib/board-model";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";

// Every read and write of a board goes through this file, sharing.ts or comments.ts,
// and each one checks who is logged in and what their role on the board lets them do.

/** An error whose message is safe to show to the user. */
export class BoardError extends Error {}

export const gone = () => new BoardError("That no longer exists, so the change wasn't saved.");
export const invalid = () => new BoardError("That change isn't valid, so it wasn't saved.");

export const getUser = cache(async () => {
  const session = await auth.api.getSession({ headers: await headers() });
  return session && { id: session.user.id, email: session.user.email };
});

export async function requireUserId() {
  const user = await getUser();
  if (!user) throw new BoardError("You've been logged out. Log in again to save changes.");
  return user.id;
}

/** Matches boards someone owns or has joined. An invitation alone isn't enough. */
export const visibleTo = (userId: string) => ({
  OR: [{ userId }, { members: { some: { userId } } }],
});

/** Reads a stored role. Anything unexpected gets the least access. */
export const sharedRole = (role: string): SharedRole => (role === "editor" ? "editor" : "viewer");

const RANK: Record<Role, number> = { viewer: 0, editor: 1, owner: 2 };

/** Throws unless the user has at least this role. Returns the board's id. */
export async function requireRole(
  tx: Prisma.TransactionClient,
  boardId: unknown,
  userId: string,
  needed: Role,
) {
  const board = await tx.board.findFirst({
    where: { id: id(boardId), ...visibleTo(userId) },
    select: { id: true, userId: true, members: { where: { userId }, select: { role: true } } },
  });
  if (!board) throw gone();
  const role = board.userId === userId ? "owner" : sharedRole(board.members[0].role);
  if (RANK[role] < RANK[needed]) {
    throw new BoardError(
      needed === "owner"
        ? "Only the board's owner can do that."
        : "You can view this board but not change it, so that wasn't saved.",
    );
  }
  return board.id;
}

// Server actions can be called with anything, so TypeScript's types don't hold here.
function text(value: unknown, max: number) {
  const trimmed = typeof value === "string" ? value.trim() : "";
  if (!trimmed || trimmed.length > max) throw invalid();
  return trimmed;
}

export function id(value: unknown) {
  if (typeof value !== "string" || !/^[a-z0-9]{20,40}$/.test(value)) throw invalid();
  return value;
}

function index(value: unknown) {
  if (!Number.isSafeInteger(value) || (value as number) < 0) throw invalid();
  return value as number;
}

function color(value: unknown) {
  if (!BOARD_COLORS.includes(value as BoardColor)) throw invalid();
  return value as BoardColor;
}

function description(value: unknown) {
  if (typeof value !== "string" || value.length > MAX_DESCRIPTION) throw invalid();
  return value.trim();
}

function dueDate(value: unknown) {
  if (value === null) return null;
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) throw invalid();
  const date = new Date(`${value}T00:00:00Z`);
  // Rejects days that don't exist, such as February 30.
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) throw invalid();
  return value;
}

export async function getBoards() {
  const userId = await requireUserId();
  const boards = await db.board.findMany({
    where: visibleTo(userId),
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      title: true,
      color: true,
      userId: true,
      user: { select: { email: true } },
      members: { where: { userId }, select: { role: true } },
      lists: { orderBy: { position: "asc" }, select: { _count: { select: { cards: true } } } },
    },
  });
  return boards.map(({ lists, ...board }) => ({
    id: board.id,
    title: board.title,
    color: board.color as BoardColor,
    /** Set on boards that belong to someone else. */
    shared:
      board.userId === userId
        ? null
        : { owner: board.user.email, role: sharedRole(board.members[0].role) },
    cardCounts: lists.map((list) => list._count.cards),
  }));
}

/** Returns null for a board that doesn't exist or isn't shared with this user. */
export const getBoard = cache(async (boardId: string): Promise<Board | null> => {
  const userId = await requireUserId();
  const board = await db.board.findFirst({
    where: { id: boardId, ...visibleTo(userId) },
    select: {
      id: true,
      title: true,
      color: true,
      userId: true,
      members: { where: { userId }, select: { role: true } },
      lists: {
        orderBy: { position: "asc" },
        select: {
          id: true,
          title: true,
          cards: {
            orderBy: { position: "asc" },
            select: {
              id: true,
              title: true,
              description: true,
              dueDate: true,
              assignees: { orderBy: { createdAt: "asc" }, select: { userId: true } },
              _count: { select: { comments: true } },
            },
          },
        },
      },
    },
  });
  return (
    board && {
      id: board.id,
      title: board.title,
      color: board.color as BoardColor,
      role: board.userId === userId ? "owner" : sharedRole(board.members[0].role),
      lists: board.lists.map((list) => ({
        ...list,
        cards: list.cards.map(({ assignees, _count, ...card }) => ({
          ...card,
          assignees: assignees.map((assignee) => assignee.userId),
          commentCount: _count.comments,
        })),
      })),
    }
  );
});

export async function createBoard(input: { title: string; color: BoardColor }) {
  const userId = await requireUserId();
  const board = await db.board.create({
    data: {
      userId,
      title: text(input.title, MAX_NAME),
      color: color(input.color),
      lists: {
        create: ["To do", "Doing", "Done"].map((title, position) => ({ title, position })),
      },
    },
  });
  return board.id;
}

export async function deleteBoard(boardId: string) {
  const userId = await requireUserId();
  await db.$transaction(async (tx) => {
    await tx.board.delete({ where: { id: await requireRole(tx, boardId, userId, "owner") } });
  });
}

export async function saveChange(boardId: string, change: Change) {
  const userId = await requireUserId();

  await db.$transaction(async (tx) => {
    // The board's name and color are the owner's. Editors change what's on it.
    const needed = change.type === "updateBoard" ? "owner" : "editor";
    const board = { id: await requireRole(tx, boardId, userId, needed) };

    // From here on, every query is limited to this board.
    const listWhere = (listId: unknown) => ({ id: id(listId), boardId: board.id });
    const cardWhere = (cardId: unknown) => ({ id: id(cardId), list: { boardId: board.id } });
    const mustMatch = ({ count }: { count: number }) => {
      if (!count) throw gone();
    };

    switch (change.type) {
      case "updateBoard":
        await tx.board.update({
          where: { id: board.id },
          data: { title: text(change.title, MAX_NAME), color: color(change.color) },
        });
        return;

      case "addList": {
        const last = await tx.list.aggregate({
          where: { boardId: board.id },
          _max: { position: true },
        });
        await tx.list.create({
          data: {
            id: id(change.id),
            title: text(change.title, MAX_NAME),
            boardId: board.id,
            position: (last._max.position ?? -1) + 1,
          },
        });
        return;
      }

      case "renameList":
        mustMatch(
          await tx.list.updateMany({
            where: listWhere(change.id),
            data: { title: text(change.title, MAX_NAME) },
          }),
        );
        return;

      case "moveList": {
        const list = await tx.list.findFirst({ where: listWhere(change.id) });
        if (!list) throw gone();
        const others = await tx.list.findMany({
          where: { boardId: board.id, id: { not: list.id } },
          orderBy: { position: "asc" },
        });
        const ordered = insertAt(others, list, index(change.index));
        for (const [position, item] of ordered.entries()) {
          if (item.position === position) continue;
          await tx.list.update({ where: { id: item.id }, data: { position } });
        }
        return;
      }

      case "deleteList": {
        const list = await tx.list.findFirst({
          where: listWhere(change.id),
          select: { id: true, _count: { select: { cards: true } } },
        });
        if (!list) throw gone();
        if (list._count.cards > index(change.cardCount)) {
          throw new BoardError(
            "That list has new cards you hadn't seen, so it wasn't deleted. Check them and try again.",
          );
        }
        await tx.list.delete({ where: { id: list.id } });
        return;
      }

      case "addCard": {
        const list = await tx.list.findFirst({ where: listWhere(change.listId) });
        if (!list) throw gone();
        const last = await tx.card.aggregate({
          where: { listId: list.id },
          _max: { position: true },
        });
        await tx.card.create({
          data: {
            id: id(change.id),
            title: text(change.title, MAX_CARD_TITLE),
            listId: list.id,
            position: (last._max.position ?? -1) + 1,
          },
        });
        return;
      }

      case "updateCard":
        mustMatch(
          await tx.card.updateMany({
            where: cardWhere(change.id),
            data: {
              title: text(change.title, MAX_CARD_TITLE),
              description: description(change.description),
              dueDate: dueDate(change.dueDate),
            },
          }),
        );
        return;

      case "assignCard":
      case "unassignCard": {
        const card = await tx.card.findFirst({ where: cardWhere(change.id) });
        if (!card) throw gone();
        const userId = change.personId;
        if (typeof userId !== "string") throw invalid();
        if (change.type === "unassignCard") {
          await tx.cardAssignee.deleteMany({ where: { cardId: card.id, userId } });
          return;
        }
        if (!(await tx.board.findFirst({ where: { id: board.id, ...visibleTo(userId) } }))) {
          throw new BoardError("That person isn't on this board, so the card wasn't assigned.");
        }
        await tx.cardAssignee.upsert({
          where: { cardId_userId: { cardId: card.id, userId } },
          create: { cardId: card.id, userId },
          update: {},
        });
        return;
      }

      case "moveCard": {
        const card = await tx.card.findFirst({ where: cardWhere(change.id) });
        const list = await tx.list.findFirst({ where: listWhere(change.listId) });
        if (!card || !list) throw gone();
        const others = await tx.card.findMany({
          where: { listId: list.id, id: { not: card.id } },
          orderBy: { position: "asc" },
        });
        const ordered = insertAt(others, card, index(change.index));
        for (const [position, item] of ordered.entries()) {
          if (item.position === position && item.listId === list.id) continue;
          await tx.card.update({
            where: { id: item.id },
            data: { position, listId: list.id },
          });
        }
        return;
      }

      case "deleteCard":
        mustMatch(await tx.card.deleteMany({ where: cardWhere(change.id) }));
        return;

      default:
        throw invalid();
    }
  });
}
