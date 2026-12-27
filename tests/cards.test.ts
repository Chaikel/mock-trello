// Assigns cards and comments on them in a temporary database.
import assert from "node:assert/strict";
import { execSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, beforeEach, mock, test } from "node:test";
import type { SharedRole } from "@/lib/board-model";

// Set before anything opens the database, so the real one is never touched.
const folder = mkdtempSync(join(tmpdir(), "lineup-test-"));
process.env.DATABASE_URL = `file:${join(folder, "test.db").replaceAll("\\", "/")}`;
process.env.BETTER_AUTH_SECRET = "only-for-tests-only-for-tests-only-for-tests";
process.env.BETTER_AUTH_URL = "http://localhost:3000";

let requestHeaders = new Headers();
mock.module("next/headers", { namedExports: { headers: async () => requestHeaders } });

let boards: typeof import("@/lib/boards");
let sharing: typeof import("@/lib/sharing");
let comments: typeof import("@/lib/comments");
let auth: typeof import("@/lib/auth").auth;
let db: typeof import("@/lib/db").db;
const people: Record<string, Headers> = {};
let boardId: string;
const cardId = "a".repeat(24);

const as = (name: string) => void (requestHeaders = people[name]);
const email = (name: string) => `${name}@example.com`;

async function signUp(name: string) {
  const { headers } = await auth.api.signUpEmail({
    body: { name, email: email(name), password: `${name}-test-password` },
    returnHeaders: true,
  });
  const cookies = headers.getSetCookie().map((cookie) => cookie.split(";")[0]);
  people[name] = new Headers({ cookie: cookies.join("; ") });
}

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

const refused = (work: Promise<unknown>, message?: RegExp) =>
  assert.rejects(work, (error: Error) => {
    assert.ok(error instanceof boards.BoardError, String(error));
    if (message) assert.match(error.message, message);
    return true;
  });

before(async () => {
  execSync("npx prisma migrate deploy", { env: process.env, stdio: "pipe" });
  ({ auth } = await import("@/lib/auth"));
  ({ db } = await import("@/lib/db"));
  boards = await import("@/lib/boards");
  sharing = await import("@/lib/sharing");
  comments = await import("@/lib/comments");
  for (const name of ["owner", "dana", "sam", "stranger"]) await signUp(name);
});

after(async () => {
  await db?.$disconnect();
  rmSync(folder, { recursive: true, force: true });
});

beforeEach(async () => {
  as("owner");
  await db.board.deleteMany();
  boardId = await boards.createBoard({ title: "Test", color: "sky" });
  const [list] = (await boards.getBoard(boardId))!.lists;
  await boards.saveChange(boardId, { type: "addCard", id: cardId, listId: list.id, title: "Card" });
  await addMember("dana", "editor");
  await addMember("sam", "viewer");
  as("owner");
});

const card = async () => (await boards.getBoard(boardId))!.lists[0].cards[0];
const list = () => comments.getComments(boardId, cardId);
const userId = async (name: string) =>
  (await db.user.findUniqueOrThrow({ where: { email: email(name) } })).id;
const assign = async (name: string, type: "assignCard" | "unassignCard" = "assignCard") =>
  boards.saveChange(boardId, { type, id: cardId, personId: await userId(name) });

test("the owner and editors assign people, including viewers", async () => {
  await assign("sam");
  as("dana");
  await assign("owner");
  await assign("owner");
  assert.deepEqual((await card()).assignees, [await userId("sam"), await userId("owner")]);
  await assign("sam", "unassignCard");
  assert.deepEqual((await card()).assignees, [await userId("owner")]);
});

test("viewers and strangers can't assign, and strangers can't be assigned", async () => {
  await refused(assign("stranger"), /isn't on this board/);
  await invite("stranger", "editor");
  await refused(assign("stranger"), /isn't on this board/);
  for (const name of ["sam", "stranger"]) {
    as(name);
    await refused(assign("dana"));
    await refused(assign("dana", "unassignCard"));
  }
  as("owner");
  assert.deepEqual((await card()).assignees, []);
});

test("comments are saved in order, and only the author can edit them", async () => {
  await comments.addComment(boardId, cardId, " First ");
  as("dana");
  await comments.addComment(boardId, cardId, "Second");
  const [first, second] = await list();
  assert.deepEqual([first.text, first.author, first.isYours], ["First", "owner", false]);
  assert.deepEqual([second.text, second.author, second.isYours], ["Second", "dana", true]);
  assert.equal((await card()).commentCount, 2);

  await comments.editComment(boardId, cardId, second.id, "Changed");
  await refused(comments.editComment(boardId, cardId, first.id, "Changed"));
  as("owner");
  await refused(comments.editComment(boardId, cardId, second.id, "Again"));
  assert.deepEqual(
    (await list()).map((comment) => [comment.text, comment.edited]),
    [["First", false], ["Changed", true]],
  );
});

test("editors delete their own comments, and the owner deletes any", async () => {
  await comments.addComment(boardId, cardId, "Owner's");
  as("dana");
  await comments.addComment(boardId, cardId, "Dana's");
  await comments.addComment(boardId, cardId, "Dana's other");
  const [owners, danas, other] = await list();
  await refused(comments.deleteComment(boardId, cardId, owners.id));
  await comments.deleteComment(boardId, cardId, danas.id);
  as("owner");
  await comments.deleteComment(boardId, cardId, other.id);
  assert.deepEqual((await list()).map((comment) => comment.text), ["Owner's"]);
});

test("viewers read comments but can't write, and strangers see nothing", async () => {
  await comments.addComment(boardId, cardId, "Hello");
  const [comment] = await list();
  as("sam");
  assert.equal((await list()).length, 1);
  for (const name of ["sam", "stranger"]) {
    as(name);
    await refused(comments.addComment(boardId, cardId, "No"));
    await refused(comments.editComment(boardId, cardId, comment.id, "No"));
    await refused(comments.deleteComment(boardId, cardId, comment.id));
  }
  await refused(list());

  // Nor by going through a board of their own.
  const own = await boards.createBoard({ title: "Own", color: "ink" });
  await refused(comments.getComments(own, cardId));
  await refused(comments.addComment(own, cardId, "No"));
  await refused(comments.deleteComment(own, cardId, comment.id));
  await refused(
    boards.saveChange(own, { type: "assignCard", id: cardId, personId: await userId("stranger") }),
  );
});

test("empty and overlong comments are refused", async () => {
  await refused(comments.addComment(boardId, cardId, "  "));
  await refused(comments.addComment(boardId, cardId, "x".repeat(2001)));
  assert.deepEqual(await list(), []);
});

test("leaving or being removed clears assignments but keeps comments", async () => {
  // A card on another board stays assigned.
  const other = await boards.createBoard({ title: "Other", color: "ink" });
  const [otherList] = (await boards.getBoard(other))!.lists;
  const otherCard = "b".repeat(24);
  await boards.saveChange(other, { type: "addCard", id: otherCard, listId: otherList.id, title: "x" });
  await sharing.sendInvite(other, { email: email("dana"), role: "editor" });
  as("dana");
  await sharing.acceptInvite((await sharing.getInvitations())[0].id);
  await boards.saveChange(other, { type: "assignCard", id: otherCard, personId: await userId("dana") });

  await comments.addComment(boardId, cardId, "Still here");
  await assign("dana");
  await assign("sam");
  await sharing.leaveBoard(boardId);
  as("owner");
  assert.deepEqual((await card()).assignees, [await userId("sam")]);
  const sam = (await sharing.getSharing(boardId))!.members[0];
  await sharing.removeMember(boardId, sam.id);
  assert.deepEqual((await card()).assignees, []);
  assert.equal((await list())[0].author, "dana");
  assert.equal((await boards.getBoard(other))!.lists[0].cards[0].assignees.length, 1);
});
