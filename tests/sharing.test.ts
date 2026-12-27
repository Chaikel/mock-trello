// Shares boards between accounts in a temporary database.
import assert from "node:assert/strict";
import { execSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, beforeEach, mock, test } from "node:test";
import type { BoardEvent, Change, SharedRole } from "@/lib/board-model";
import { setPublisher } from "@/lib/live";

// Set before anything opens the database, so the real one is never touched.
const folder = mkdtempSync(join(tmpdir(), "lineup-test-"));
process.env.DATABASE_URL = `file:${join(folder, "test.db").replaceAll("\\", "/")}`;
process.env.BETTER_AUTH_SECRET = "only-for-tests-only-for-tests-only-for-tests";
process.env.BETTER_AUTH_URL = "http://localhost:3000";

let requestHeaders = new Headers();
mock.module("next/headers", { namedExports: { headers: async () => requestHeaders } });

let boards: typeof import("@/lib/boards");
let sharing: typeof import("@/lib/sharing");
let auth: typeof import("@/lib/auth").auth;
let db: typeof import("@/lib/db").db;
const people: Record<string, Headers> = {};
let boardId: string;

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
  for (const name of ["owner", "dana", "sam", "guesser"]) await signUp(name);
});

after(async () => {
  await db?.$disconnect();
  rmSync(folder, { recursive: true, force: true });
});

beforeEach(async () => {
  as("owner");
  await db.board.deleteMany();
  boardId = await boards.createBoard({ title: "Test", color: "sky" });
});

test("an invitation gives no access until it's accepted", async () => {
  await invite("dana", "editor");
  as("dana");
  assert.equal(await boards.getBoard(boardId), null);
  assert.equal(await sharing.getSharing(boardId), null);
  assert.deepEqual(await boards.getBoards(), []);

  const [invitation] = await sharing.getInvitations();
  assert.equal(invitation.from, email("owner"));
  assert.deepEqual(invitation.board, { title: "Test", color: "sky" });
  await sharing.acceptInvite(invitation.id);

  assert.equal((await boards.getBoard(boardId))?.role, "editor");
  assert.deepEqual((await boards.getBoards())[0].shared, { owner: email("owner"), role: "editor" });
  assert.deepEqual(await sharing.getInvitations(), []);
  await refused(sharing.acceptInvite(invitation.id), /no longer available/);
});

test("a declined invitation gives no access, and can be sent again", async () => {
  await invite("dana", "viewer");
  as("dana");
  const [invitation] = await sharing.getInvitations();
  await sharing.declineInvite(invitation.id);
  await refused(sharing.acceptInvite(invitation.id));
  assert.equal(await boards.getBoard(boardId), null);
  await invite("dana", "viewer");
});

test("a cancelled invitation can't be accepted", async () => {
  await invite("dana", "viewer");
  const [sent] = (await sharing.getSharing(boardId))!.invites;
  await sharing.cancelInvite(boardId, sent.id);
  as("dana");
  assert.deepEqual(await sharing.getInvitations(), []);
  await refused(sharing.acceptInvite(sent.id));
});

test("nobody else can answer an invitation", async () => {
  await invite("dana", "editor");
  const [sent] = (await sharing.getSharing(boardId))!.invites;
  for (const name of ["owner", "sam"]) {
    as(name);
    await refused(sharing.acceptInvite(sent.id));
    await refused(sharing.declineInvite(sent.id));
  }
  as("dana");
  assert.equal((await sharing.getInvitations()).length, 1);
});

test("invitations that make no sense are refused with a reason", async () => {
  const send = (address: string, role = "viewer") =>
    sharing.sendInvite(boardId, { email: address, role: role as SharedRole });
  await refused(send("nobody@example.com"), /No account/);
  await refused(send(email("owner")), /That's you/);
  await refused(send("not an email"), /full email/);
  await refused(send(email("dana"), "owner"));
  await send(` ${email("dana").toUpperCase()} `);
  await refused(send(email("dana")), /already has an invitation/);
  await addMember("sam", "viewer");
  as("owner");
  await refused(send(email("sam")), /already on this board/);
});

test("each role can make only its own changes", async () => {
  const [todo, doing] = (await boards.getBoard(boardId))!.lists;
  const cardId = "a".repeat(24);
  const listId = "b".repeat(24);
  const changes: Change[] = [
    { type: "addList", id: listId, title: "New" },
    { type: "renameList", id: listId, title: "Newer" },
    { type: "moveList", id: listId, index: 0 },
    { type: "deleteList", id: listId, cardCount: 0 },
    { type: "addCard", id: cardId, listId: todo.id, title: "Card" },
    { type: "updateCard", id: cardId, title: "Edited", description: "", dueDate: null },
    { type: "moveCard", id: cardId, listId: doing.id, index: 0 },
    { type: "deleteCard", id: cardId },
  ];
  const rename: Change = { type: "updateBoard", title: "Renamed", color: "ink" };
  await addMember("dana", "editor");
  await addMember("sam", "viewer");

  as("sam");
  const before = await boards.getBoard(boardId);
  for (const change of [...changes, rename]) {
    await refused(boards.saveChange(boardId, change));
  }
  assert.deepEqual(await boards.getBoard(boardId), before);

  as("dana");
  for (const change of changes) await boards.saveChange(boardId, change);
  await refused(boards.saveChange(boardId, rename), /Only the board's owner/);

  as("owner");
  for (const change of [...changes, rename]) await boards.saveChange(boardId, change);
});

test("only the owner manages people or deletes the board", async () => {
  await addMember("dana", "editor");
  await addMember("sam", "viewer");
  await invite("guesser", "viewer");
  const all = (await sharing.getSharing(boardId))!;
  const [dana, sam] = all.members;

  for (const name of ["dana", "sam"]) {
    as(name);
    await refused(sharing.sendInvite(boardId, { email: email("guesser"), role: "viewer" }));
    await refused(sharing.cancelInvite(boardId, all.invites[0].id));
    await refused(sharing.changeRole(boardId, name === "dana" ? dana.id : sam.id, "editor"));
    await refused(sharing.removeMember(boardId, name === "dana" ? sam.id : dana.id));
    await refused(boards.deleteBoard(boardId));

    // Nor by going through a board of their own.
    const own = await boards.createBoard({ title: "Own", color: "ink" });
    await refused(sharing.changeRole(own, sam.id, "editor"));
    await refused(sharing.removeMember(own, dana.id));
    await refused(sharing.cancelInvite(own, all.invites[0].id));

    // Other members' emails and pending invitations stay with the owner.
    const seen = (await sharing.getSharing(boardId))!;
    assert.deepEqual(seen.invites, []);
    assert.deepEqual(
      seen.members.map((member) => member.label),
      name === "dana" ? [email("dana"), "sam"] : ["dana", email("sam")],
    );
  }
  as("owner");
  assert.deepEqual(await sharing.getSharing(boardId), all);
});

test("role changes, removal and leaving take effect at once", async () => {
  await addMember("dana", "viewer");
  as("owner");
  const [dana] = (await sharing.getSharing(boardId))!.members;
  await sharing.changeRole(boardId, dana.id, "editor");
  as("dana");
  await boards.saveChange(boardId, { type: "addList", id: "c".repeat(24), title: "New" });
  as("owner");
  await sharing.removeMember(boardId, dana.id);
  as("dana");
  assert.equal(await boards.getBoard(boardId), null);
  await refused(
    boards.saveChange(boardId, { type: "deleteList", id: "c".repeat(24), cardCount: 0 }),
  );

  await addMember("dana", "viewer");
  await sharing.leaveBoard(boardId);
  assert.equal(await boards.getBoard(boardId), null);
  as("owner");
  await sharing.leaveBoard(boardId);
  assert.equal((await boards.getBoard(boardId))?.role, "owner");
});

test("guessing emails is limited", async () => {
  as("guesser");
  const own = await boards.createBoard({ title: "Own", color: "ink" });
  const guess = (n: number) =>
    sharing.sendInvite(own, { email: `guess${n}@example.com`, role: "viewer" });
  for (let n = 0; n < 20; n++) await refused(guess(n), /No account/);
  await refused(guess(20), /Wait an hour/);
});

test("everything saved is sent with the next version, and nothing refused is", async () => {
  const sent: BoardEvent[] = [];
  setPublisher((id, event) => void (id === boardId && sent.push(event)));
  try {
    const start = (await boards.getBoard(boardId))!;
    await invite("dana", "editor");
    assert.equal(sent.length, 0, "an invitation is only the owner's business");
    as("dana");
    const [invitation] = await sharing.getInvitations();
    await sharing.acceptInvite(invitation.id);
    const listId = start.lists[0].id;
    const cardId = "e".repeat(24);
    const extra = { type: "addCard", id: cardId, listId, title: "  Trim me  ", secret: "x" } as Change;
    const version = await boards.saveChange(boardId, extra);
    await refused(boards.saveChange(boardId, { type: "updateBoard", title: "No", color: "ink" }));
    await refused(boards.saveChange(boardId, { type: "updateCard", id: cardId }));
    await boards.saveChange(boardId, { type: "updateCard", id: cardId, dueDate: "2027-02-01" });
    as("owner");
    const [member] = (await sharing.getSharing(boardId))!.members;
    await sharing.changeRole(boardId, member.id, "viewer");
    await sharing.removeMember(boardId, member.id);

    assert.deepEqual(sent.map((event) => event.type), ["people", "change", "change", "people", "people"]);
    assert.deepEqual(sent.map((event) => event.version - start.version), [1, 2, 3, 4, 5]);
    assert.equal(version, start.version + 2);
    assert.ok(sent[1].type === "change");
    assert.deepEqual(sent[1].change, { type: "addCard", id: cardId, listId, title: "Trim me" });
    assert.ok(!JSON.stringify(sent).includes("@"), "no emails are sent");
    const end = (await boards.getBoard(boardId))!;
    assert.equal(end.version, start.version + 5);
    assert.deepEqual(end.lists[0].cards[0].title, "Trim me");
    assert.equal(end.lists[0].cards[0].dueDate, "2027-02-01");
  } finally {
    setPublisher(undefined);
  }
});
