import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { MAX_COMMENT, type Comment, type Role } from "@/lib/board-model";
import { BoardError, gone, id, invalid, requireRole, requireUserId } from "@/lib/boards";
import { db } from "@/lib/db";
import { nextVersion, publish, tellPeople } from "@/lib/live";
import { addNotifications, peopleNotified } from "@/lib/notify";

// Everyone on a board can read its comments. The owner and editors can write them.

const commentGone = () => new BoardError("That comment no longer exists.");

function commentText(value: unknown) {
  const text = typeof value === "string" ? value.trim() : "";
  if (!text || text.length > MAX_COMMENT) throw invalid();
  return text;
}

/** Throws unless the card is on the board and the user has at least this role. */
async function requireCard(
  tx: Prisma.TransactionClient,
  boardId: string,
  cardId: string,
  userId: string,
  needed: Role,
) {
  const board = await requireRole(tx, boardId, userId, needed);
  const card = await tx.card.findFirst({
    where: { id: id(cardId), list: { boardId: board } },
    select: { id: true, list: { select: { board: { select: { userId: true } } } } },
  });
  if (!card) throw gone();
  return { id: card.id, isOwner: card.list.board.userId === userId };
}

/**
 * Changes a card's comments, then tells everyone on the board how many there are now.
 * The work returns the people whose notifications it changed.
 */
async function changeComments(
  boardId: string,
  cardId: string,
  work: (
    tx: Prisma.TransactionClient,
    card: { id: string; isOwner: boolean },
    userId: string,
  ) => Promise<string[] | void>,
) {
  const userId = await requireUserId();
  let told: string[] = [];
  const saved = await db.$transaction(async (tx) => {
    const card = await requireCard(tx, boardId, cardId, userId, "editor");
    told = (await work(tx, card, userId)) ?? [];
    return {
      cardId: card.id,
      commentCount: await tx.comment.count({ where: { cardId: card.id } }),
      version: await nextVersion(tx, boardId),
    };
  });
  publish(boardId, { type: "comments", by: userId, ...saved });
  tellPeople(told);
}

/** Who a new comment is for: people assigned to the card or already in the conversation. */
async function followers(tx: Prisma.TransactionClient, boardId: string, cardId: string) {
  const people = await tx.user.findMany({
    where: {
      AND: [
        { OR: [{ boards: { some: { id: boardId } } }, { memberships: { some: { boardId } } }] },
        { OR: [{ assignments: { some: { cardId } } }, { comments: { some: { cardId } } }] },
      ],
    },
    select: { id: true },
  });
  return people.map((person) => person.id);
}

export async function getComments(boardId: string, cardId: string): Promise<Comment[]> {
  const userId = await requireUserId();
  const card = await requireCard(db, boardId, cardId, userId, "viewer");
  const comments = await db.comment.findMany({
    where: { cardId: card.id },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    include: { author: { select: { name: true } } },
  });
  return comments.map((comment) => ({
    id: comment.id,
    text: comment.text,
    author: comment.author.name,
    isYours: comment.authorId === userId,
    createdAt: comment.createdAt.toISOString(),
    edited: comment.editedAt !== null,
  }));
}

export async function addComment(boardId: string, cardId: string, text: string) {
  await changeComments(boardId, cardId, async (tx, card, userId) => {
    const comment = await tx.comment.create({
      data: { cardId: card.id, authorId: userId, text: commentText(text) },
    });
    return addNotifications(tx, await followers(tx, boardId, card.id), {
      type: "comment",
      actorId: userId,
      boardId,
      cardId: card.id,
      commentId: comment.id,
    });
  });
}

/** Only the author can edit a comment. */
export async function editComment(
  boardId: string,
  cardId: string,
  commentId: string,
  text: string,
) {
  await changeComments(boardId, cardId, async (tx, card, userId) => {
    const { count } = await tx.comment.updateMany({
      where: { id: id(commentId), cardId: card.id, authorId: userId },
      data: { text: commentText(text), editedAt: new Date() },
    });
    if (!count) throw commentGone();
  });
}

/** The author can delete a comment, and so can the board's owner. */
export async function deleteComment(boardId: string, cardId: string, commentId: string) {
  await changeComments(boardId, cardId, async (tx, card, userId) => {
    const where = {
      id: id(commentId),
      cardId: card.id,
      ...(card.isOwner ? {} : { authorId: userId }),
    };
    const told = await peopleNotified(tx, { comment: where });
    const { count } = await tx.comment.deleteMany({ where });
    if (!count) throw commentGone();
    return told;
  });
}
