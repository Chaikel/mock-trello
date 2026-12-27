// Checks who is notified about what, in a temporary database.
import assert from "node:assert/strict";
import { execSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, beforeEach, mock, test } from "node:test";
import type { SharedRole } from "@/lib/board-model";
import { setTellPeople } from "@/lib/live";
import { describeNotice } from "@/lib/notification-model";

// Set before anything opens the database, so the real one is never touched.
const folder = mkdtempSync(join(tmpdir(), "lineup-test-"));
process.env.DATABASE_URL = `file:${join(folder, "test.db").replaceAll("\\", "/")}`;
process.env.BETTER_AUTH_SECRET = "only-for-tests-only-for-tests-only-for-tests";
process.env.BETTER_AUTH_URL = "http://localhost:3000";

let requestHeaders = new Headers();
mock.module("next/headers", { namedExports: { headers: async () => requestHeaders } });

let boards: typeof import("@/lib/boards");
let comments: typeof import("@/lib/comments");
let sharing: typeof import("@/lib/sharing");
let notifications: typeof import("@/lib/notifications");
let db: typeof import("@/lib/db").db;
const people: Record<string, { headers: Headers; id: string }> = {};
let told: string[] = [];
let boardId: string;
const CARD = "a".repeat(24);

const as = (name: string) => void (requestHeaders = people[name].headers);
const email = (name: string) => `${name}@example.com`;

before(async () => {
  execSync("npx prisma migrate deploy", { env: process.env, stdio: "pipe" });
  const { auth } = await import("@/lib/auth");
  ({ db } = await import("@/lib/db"));
  boards = await import("@/lib/boards");
  comments = await import("@/lib/comments");
  sharing = await import("@/lib/sharing");
  notifications = await import("@/lib/notifications");
  for (const name of ["owner", "dana", "sam", "eve"]) {
    const { headers, response } = await auth.api.signUpEmail({
      body: { name, email: email(name), password: `${name}-test-password` },
      returnHeaders: true,
    });
    const cookie = headers.getSetCookie().map((value) => value.split(";")[0]).join("; ");
    people[name] = { headers: new Headers({ cookie }), id: response.user.id };
  }
});

after(async () => {
  setTellPeople(undefined);
  await db?.$disconnect();
  rmSync(folder, { recursive: true, force: true });
});

/** A board with dana as editor, sam as viewer, one card, and nothing unread. */
beforeEach(async () => {
  as("owner");
  await db.board.deleteMany();
  boardId = await boards.createBoard({ title: "Launch", color: "sky" });
  // Added directly, as sending this many invitations would reach the limit.
  await db.boardMember.createMany({
    data: [
      { boardId, userId: people.dana.id, role: "editor" },
      { boardId, userId: people.sam.id, role: "viewer" },
    ],
  });
  const { lists } = (await boards.getBoard(boardId))!;
  await boards.saveChange(boardId, { type: "addCard", id: CARD, listId: lists[0].id, title: "Fix login" });
  await db.notification.deleteMany();
  told = [];
  setTellPeople((ids) => void told.push(...[...ids].map((id) => nameOf(id))));
});

const nameOf = (id: string) => Object.keys(people).find((name) => people[name].id === id)!;

async function invite(name: string, role: SharedRole) {
  as("owner");
  await sharing.sendInvite(boardId, { email: email(name), role });
}
async function addMember(name: string, role: SharedRole) {
  await invite(name, role);
  as(name);
  const [invitation] = await sharing.getInvitations();
  await sharing.acceptInvite(invitation.id);
}
async function memberId(name: string) {
  as("owner");
  const { members } = (await sharing.getSharing(boardId))!;
  return members.find((member) => member.label === email(name))!.id;
}
async function assign(by: string, name: string, on = true) {
  as(by);
  const type = on ? "assignCard" : "unassignCard";
  await boards.saveChange(boardId, { type, id: CARD, personId: people[name].id });
}
async function comment(by: string, text: string) {
  as(by);
  await comments.addComment(boardId, CARD, text);
}
/** What someone's panel says. Unread rows start with a star. */
async function panel(name: string) {
  as(name);
  const { unread, notices } = await notifications.getNotices();
  assert.equal(unread, notices.filter((notice) => notice.unread).length, "the count matches the rows");
  assert.equal(await notifications.getUnreadCount(), unread);
  return notices.map((notice) => (notice.unread ? "* " : "") + describeNotice(notice).join(""));
}

test("being assigned a card notifies that person, once", async () => {
  await assign("dana", "sam");
  await assign("owner", "sam");
  await assign("dana", "dana");
  assert.deepEqual(await panel("sam"), ["* dana assigned you Fix login"]);
  assert.deepEqual(await panel("dana"), []);
  assert.deepEqual(await panel("owner"), []);
  assert.deepEqual(told, ["sam"]);
  await assign("dana", "sam", false);
  assert.deepEqual(await panel("sam"), []);
  assert.deepEqual(told, ["sam", "sam"]);
});

test("a comment notifies the assigned and earlier commenters, in one row", async () => {
  await comment("dana", "First");
  assert.deepEqual(told, []);
  await assign("owner", "sam");
  await comment("owner", "Second");
  await comment("dana", "Third");
  assert.deepEqual(await panel("sam"), [
    "* dana and owner commented on Fix login",
    "* owner assigned you Fix login",
  ]);
  assert.deepEqual(await panel("dana"), ["* owner commented on Fix login"]);
  assert.deepEqual(await panel("owner"), ["* dana commented on Fix login"]);
  as("sam");
  const [row] = (await notifications.getNotices()).notices;
  assert.equal(row.excerpt, "Third");

  // Read together, they stay together, and the next one starts a new row.
  await notifications.markRead({ cardId: CARD });
  await comment("dana", "Fourth");
  assert.deepEqual(await panel("sam"), [
    "* dana commented on Fix login",
    "dana and owner commented on Fix login",
    "owner assigned you Fix login",
  ]);
});

test("moving, editing and renaming notify nobody, and nor does a refused change", async () => {
  await assign("owner", "dana");
  told = [];
  as("owner");
  const { lists } = (await boards.getBoard(boardId))!;
  await boards.saveChange(boardId, { type: "moveCard", id: CARD, listId: lists[1].id, index: 0 });
  await boards.saveChange(boardId, { type: "updateCard", id: CARD, title: "Fix sign-in" });
  await assert.rejects(comments.addComment(boardId, CARD, "  "));
  await assert.rejects(comment("sam", "Viewers can't"));
  assert.deepEqual(told, []);
  assert.deepEqual(await panel("dana"), ["* owner assigned you Fix sign-in"]);
});

test("invitations stay unread until they're answered", async () => {
  await invite("eve", "viewer");
  assert.deepEqual(await panel("eve"), [`* ${email("owner")} invited you to Launch as a viewer`]);
  await notifications.markRead({ upTo: new Date(Date.now() + 1000).toISOString() });
  const { unread, notices } = await notifications.getNotices();
  assert.equal(unread, 1);
  await sharing.acceptInvite(notices[0].inviteId!);
  assert.deepEqual(await panel("eve"), []);
  assert.deepEqual(await panel("owner"), ["* eve joined Launch"]);
  assert.deepEqual(told, ["eve", "eve", "owner"]);

  as("eve");
  await sharing.leaveBoard(boardId);
  await invite("eve", "editor");
  as("owner");
  const [sent] = (await sharing.getSharing(boardId))!.invites;
  await sharing.cancelInvite(boardId, sent.id);
  assert.deepEqual(await panel("eve"), []);
});

test("a new role is told once, and removal hides everything else about the board", async () => {
  const dana = await memberId("dana");
  await assign("owner", "dana");
  await sharing.changeRole(boardId, dana, "editor");
  await sharing.changeRole(boardId, dana, "viewer");
  await sharing.changeRole(boardId, dana, "editor");
  assert.deepEqual(await panel("dana"), [
    "* owner made you an editor on Launch",
    "* owner assigned you Fix login",
  ]);
  as("owner");
  await sharing.removeMember(boardId, dana);
  await boards.saveChange(boardId, { type: "updateBoard", title: "Secret", color: "ink" });
  await comment("owner", "Not for dana");
  assert.deepEqual(await panel("dana"), ["* owner removed you from Launch"]);

  await addMember("dana", "viewer");
  assert.deepEqual(await panel("dana"), []);
});

test("someone who left isn't told about comments", async () => {
  await comment("dana", "Bye");
  await sharing.leaveBoard(boardId);
  told = [];
  await comment("owner", "Are you there?");
  assert.deepEqual(told, []);
  assert.deepEqual(await panel("dana"), []);
});

test("deleting a comment, card, list or board takes its notifications along", async () => {
  await assign("owner", "sam");
  await comment("dana", "Oops");
  const [{ id }] = await comments.getComments(boardId, CARD);
  told = [];
  await comments.deleteComment(boardId, CARD, id);
  assert.deepEqual(told, ["sam"]);
  assert.deepEqual(await panel("sam"), ["* owner assigned you Fix login"]);

  as("owner");
  await boards.saveChange(boardId, { type: "deleteCard", id: CARD });
  assert.deepEqual(await panel("sam"), []);
  assert.deepEqual(told, ["sam", "sam"]);

  as("owner");
  const [list] = (await boards.getBoard(boardId))!.lists;
  await boards.saveChange(boardId, { type: "addCard", id: CARD, listId: list.id, title: "Again" });
  await assign("owner", "sam");
  told = [];
  await boards.saveChange(boardId, { type: "deleteList", id: list.id, cardCount: 1 });
  assert.deepEqual(told, ["sam"]);
  await invite("eve", "viewer");
  told = [];
  await boards.deleteBoard(boardId);
  assert.deepEqual(told, ["eve"]);
  assert.deepEqual(await panel("eve"), []);
});

test("people can only mark their own, and nonsense is refused", async () => {
  await assign("owner", "sam");
  as("sam");
  const [{ id }] = (await notifications.getNotices()).notices;
  as("dana");
  await notifications.markRead({ noticeId: id });
  await notifications.markRead({ cardId: CARD });
  assert.deepEqual(await panel("sam"), ["* owner assigned you Fix login"]);
  for (const bad of [null, {}, "all", { cardId: {} }, { noticeId: "" }, { upTo: { not: 1 } }]) {
    await assert.rejects(notifications.markRead(bad as never), boards.BoardError);
  }
  told = [];
  await notifications.markRead({ noticeId: id });
  await notifications.markRead({ noticeId: id });
  assert.deepEqual(told, ["sam"], "nothing is sent when nothing changed");
  assert.deepEqual(await panel("sam"), ["owner assigned you Fix login"]);
  requestHeaders = new Headers();
  await assert.rejects(notifications.getNotices(), boards.BoardError);
});

test("old notifications are cleared when a new one comes, except invitations", async () => {
  await assign("owner", "sam");
  await invite("eve", "viewer");
  await db.notification.updateMany({ data: { createdAt: new Date("2020-01-01") } });
  await comment("dana", "New");
  assert.deepEqual(await panel("sam"), ["* dana commented on Fix login"]);
  assert.equal((await panel("eve")).length, 1);
});
