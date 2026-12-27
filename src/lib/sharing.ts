import "server-only";
import {
  MAX_EMAIL,
  SHARED_ROLES,
  type BoardColor,
  type Invitation,
  type SharedRole,
  type Sharing,
} from "@/lib/board-model";
import { BoardError, id, invalid, requireRole, requireUserId, sharedRole, visibleTo } from "@/lib/boards";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { nextVersion, publish, tellPeople } from "@/lib/live";
import { addNotifications, peopleNotified } from "@/lib/notify";

// Who can open a board. Someone invited has no access until they accept.

/** Tells everyone on the board to load its people again, and disconnects anyone removed. */
const peopleChanged = (boardId: string, by: string, version: number) =>
  publish(boardId, { type: "people", by, version });

const INVITES_PER_HOUR = 20;
const HOUR = 60 * 60 * 1000;

const inviteGone = () => new BoardError("That invitation is no longer available.");
const memberGone = () => new BoardError("That person is no longer on this board.");

function role(value: unknown) {
  if (!SHARED_ROLES.includes(value as SharedRole)) throw invalid();
  return value as SharedRole;
}

function emailAddress(value: unknown) {
  const email = typeof value === "string" ? value.trim().toLowerCase() : "";
  if (email.length > MAX_EMAIL || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new BoardError("Enter a full email address, such as name@example.com.");
  }
  return email;
}

// The answer to an invitation shows whether an email has an account, so guesses are
// limited. Kept in memory, like the login limits, so a restart clears it.
const recentTries = new Map<string, number[]>();

function limitTries(userId: string) {
  const now = Date.now();
  for (const [key, times] of recentTries) {
    if (times[times.length - 1] <= now - HOUR) recentTries.delete(key);
  }
  const tries = (recentTries.get(userId) ?? []).filter((time) => time > now - HOUR);
  if (tries.length >= INVITES_PER_HOUR) {
    throw new BoardError("You've sent a lot of invitations. Wait an hour, then try again.");
  }
  recentTries.set(userId, [...tries, now]);
}

/** Returns null if the user can't open the board. Only the owner sees emails and invitations. */
export async function getSharing(boardId: string): Promise<Sharing | null> {
  const userId = await requireUserId();
  const board = await db.board.findFirst({
    where: { id: boardId, ...visibleTo(userId) },
    select: {
      userId: true,
      user: { select: { id: true, name: true, email: true } },
      members: {
        orderBy: { createdAt: "asc" },
        select: { id: true, role: true, user: { select: { id: true, name: true, email: true } } },
      },
      invites: {
        orderBy: { createdAt: "asc" },
        select: { id: true, role: true, user: { select: { email: true } } },
      },
    },
  });
  if (!board) return null;
  const isOwner = board.userId === userId;
  const everyone = [board.user, ...board.members.map((member) => member.user)];
  const sameName = (name: string) => everyone.filter((user) => user.name === name).length > 1;
  return {
    owner: board.user.email,
    members: board.members.map(({ id, role, user }) => ({
      id,
      label: isOwner || user.id === userId ? user.email : user.name,
      role: sharedRole(role),
      isYou: user.id === userId,
    })),
    invites: isOwner
      ? board.invites.map(({ id, role, user }) => ({
          id,
          email: user.email,
          role: sharedRole(role),
        }))
      : [],
    people: everyone.map(({ id, name, email }) => ({
      id,
      // The owner can see emails, which tell two people with the same name apart.
      name: isOwner && sameName(name) ? email : name,
    })),
  };
}

/** Invitations waiting for the logged-in user's answer. */
export async function getInvitations(): Promise<Invitation[]> {
  const userId = await requireUserId();
  const invites = await db.boardInvite.findMany({
    where: { userId },
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      role: true,
      invitedBy: { select: { email: true } },
      board: { select: { title: true, color: true } },
    },
  });
  return invites.map(({ id, role, invitedBy, board }) => ({
    id,
    role: sharedRole(role),
    from: invitedBy.email,
    board: { title: board.title, color: board.color as BoardColor },
  }));
}

export async function sendInvite(boardId: string, input: { email: string; role: SharedRole }) {
  const userId = await requireUserId();
  const told = await db.$transaction(async (tx) => {
    const board = await requireRole(tx, boardId, userId, "owner");
    const email = emailAddress(input?.email);
    const newRole = role(input.role);
    limitTries(userId);

    const person = await tx.user.findUnique({ where: { email }, select: { id: true } });
    if (!person) {
      throw new BoardError(`No account uses ${email}. Ask them to sign up, then invite them.`);
    }
    if (person.id === userId) throw new BoardError("That's you. You already own this board.");

    const both = { boardId_userId: { boardId: board, userId: person.id } };
    if (await tx.boardMember.findUnique({ where: both })) {
      throw new BoardError(`${email} is already on this board.`);
    }
    if (await tx.boardInvite.findUnique({ where: both })) {
      throw new BoardError(`${email} already has an invitation to this board.`);
    }
    const invite = await tx.boardInvite.create({
      data: { boardId: board, userId: person.id, invitedById: userId, role: newRole },
    });
    return addNotifications(tx, [person.id], {
      type: "invite",
      actorId: userId,
      boardId: board,
      inviteId: invite.id,
      role: newRole,
    });
  });
  tellPeople(told);
}

export async function cancelInvite(boardId: string, inviteId: string) {
  const userId = await requireUserId();
  const told = await db.$transaction(async (tx) => {
    const board = await requireRole(tx, boardId, userId, "owner");
    const where = { id: id(inviteId), boardId: board };
    const people = await peopleNotified(tx, { invite: where });
    const { count } = await tx.boardInvite.deleteMany({ where });
    if (!count) throw inviteGone();
    return people;
  });
  tellPeople(told);
}

export async function acceptInvite(inviteId: string) {
  const userId = await requireUserId();
  const joined = await db.$transaction(async (tx) => {
    const invite = await tx.boardInvite.findFirst({ where: { id: id(inviteId), userId } });
    if (!invite) throw inviteGone();
    await tx.boardInvite.delete({ where: { id: invite.id } });
    await tx.boardMember.create({
      data: { boardId: invite.boardId, userId, role: sharedRole(invite.role) },
    });
    const { boardId } = invite;
    // From an earlier time on this board, such as being removed from it.
    await tx.notification.deleteMany({ where: { userId, boardId } });
    const board = await tx.board.findUniqueOrThrow({
      where: { id: boardId },
      select: { userId: true },
    });
    const told = await addNotifications(tx, [board.userId], {
      type: "joined",
      actorId: userId,
      boardId,
    });
    return { boardId, version: await nextVersion(tx, boardId), told };
  });
  peopleChanged(joined.boardId, userId, joined.version);
  tellPeople([userId, ...joined.told]);
}

export async function declineInvite(inviteId: string) {
  const userId = await requireUserId();
  const { count } = await db.boardInvite.deleteMany({ where: { id: id(inviteId), userId } });
  if (!count) throw inviteGone();
  tellPeople([userId]);
}

export async function changeRole(boardId: string, memberId: string, newRole: SharedRole) {
  const userId = await requireUserId();
  let told: string[] = [];
  const version = await db.$transaction(async (tx) => {
    const board = await requireRole(tx, boardId, userId, "owner");
    const member = await tx.boardMember.findFirst({
      where: { id: id(memberId), boardId: board },
    });
    if (!member) throw memberGone();
    const next = role(newRole);
    if (next !== member.role) {
      await tx.boardMember.update({ where: { id: member.id }, data: { role: next } });
      // Only the role they have now matters.
      await tx.notification.deleteMany({
        where: { type: "role", boardId: board, userId: member.userId },
      });
      told = await addNotifications(tx, [member.userId], {
        type: "role",
        actorId: userId,
        boardId: board,
        role: next,
      });
    }
    return nextVersion(tx, board);
  });
  peopleChanged(boardId, userId, version);
  tellPeople(told);
}

export async function removeMember(boardId: string, memberId: string) {
  const userId = await requireUserId();
  let told: string[] = [];
  const version = await db.$transaction(async (tx) => {
    const board = await requireRole(tx, boardId, userId, "owner");
    const member = await tx.boardMember.findFirst({
      where: { id: id(memberId), boardId: board },
      select: { userId: true, board: { select: { title: true } } },
    });
    if (!member) throw memberGone();
    await endMembership(tx, board, member.userId);
    told = await addNotifications(tx, [member.userId], {
      type: "removed",
      actorId: userId,
      boardId: board,
      boardTitle: member.board.title,
    });
    return nextVersion(tx, board);
  });
  peopleChanged(boardId, userId, version);
  tellPeople(told);
}

/** Their comments stay, but their cards are free for someone else and their notifications go. */
async function endMembership(tx: Prisma.TransactionClient, boardId: string, userId: string) {
  const { count } = await tx.boardMember.deleteMany({ where: { boardId, userId } });
  if (!count) return false;
  await tx.cardAssignee.deleteMany({ where: { userId, card: { list: { boardId } } } });
  await tx.notification.deleteMany({ where: { userId, boardId } });
  return true;
}

/** Does nothing if they've already been removed. The owner isn't a member, so can't leave. */
export async function leaveBoard(boardId: string) {
  const userId = await requireUserId();
  const version = await db.$transaction(async (tx) =>
    (await endMembership(tx, id(boardId), userId)) ? nextVersion(tx, boardId) : null,
  );
  if (version === null) return;
  peopleChanged(boardId, userId, version);
  tellPeople([userId]);
}
