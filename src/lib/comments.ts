import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { MAX_COMMENT, type Comment, type Role } from "@/lib/board-model";
import { BoardError, gone, id, invalid, requireRole, requireUserId } from "@/lib/boards";
import { db } from "@/lib/db";
import { nextVersion, publish } from "@/lib/live";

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

/** Changes a card's comments, then tells everyone on the board how many there are now. */
async function changeComments(
  boardId: string,
  cardId: string,
  work: (
    tx: Prisma.TransactionClient,
    card: { id: string; isOwner: boolean },
    userId: string,
  ) => Promise<void>,
) {
  const userId = await requireUserId();
  const saved = await db.$transaction(async (tx) => {
    const card = await requireCard(tx, boardId, cardId, userId, "editor");
    await work(tx, card, userId);
    return {
      cardId: card.id,
      commentCount: await tx.comment.count({ where: { cardId: card.id } }),
      version: await nextVersion(tx, boardId),
    };
  });
  publish(boardId, { type: "comments", by: userId, ...saved });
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
    await tx.comment.create({
      data: { cardId: card.id, authorId: userId, text: commentText(text) },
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
    const { count } = await tx.comment.deleteMany({
      where: {
        id: id(commentId),
        cardId: card.id,
        ...(card.isOwner ? {} : { authorId: userId }),
      },
    });
    if (!count) throw commentGone();
  });
}
