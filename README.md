# Lineup

A Trello-style task board. The name is set in `src/lib/brand.ts`.

So far:

- Sign up and log in with email and password, and reset a forgotten password.
- Make boards with lists and cards, and drag them into order. Boards are private
  until their owner shares them.
- Assign cards to people on the board, and comment on cards.
- See other people's changes as they happen, who else is looking at the board, and which
  card they have open.
- Share a board by inviting someone by the email on their account. The invitation
  appears on their Boards page, where they accept or decline. No email is sent.

| Role   | Can do                                                                   |
| ------ | ------------------------------------------------------------------------ |
| Owner  | Everything, including people, the board's name and color, and deleting it |
| Editor | Change lists and cards, assign people, and comment                       |
| Viewer | Open the board and read its cards and comments                           |

The owner is whoever made the board. Editors and viewers can leave it, which clears
their assigned cards but keeps their comments. People edit and delete their own
comments; the owner can delete anyone's.

All reading and saving of boards goes through `src/lib/boards.ts`, sharing through
`src/lib/sharing.ts`, and comments through `src/lib/comments.ts`. They check who is
logged in and what their role allows. Keep it that way when adding features.

## Live updates

`server.ts` runs Next.js and a WebSocket server on one port, so start the app with
`npm run dev` or `npm start`, not `next dev` or `next start`.

- Changes are saved by server actions, never over the WebSocket. Once a change is
  committed, `publish` in `src/lib/live.ts` sends it to everyone on the board.
- Every change calls `nextVersion` in its transaction. A browser that sees a gap in the
  versions loads the board again. Anything new that changes a board must do both.
- `src/lib/live-server.ts` handles connections. It asks `/api/live` whether someone may
  connect, and asks again regularly and whenever people on the board change.
- In the browser, `board-state.ts` decides what's on screen and `use-live.ts` holds the
  connection.

This needs one server that stays running, so serverless hosting such as Vercel won't
work. Running several would mean replacing SQLite and having `publish` reach them all.
If a proxy sits in front, it must pass WebSocket upgrades for `/live` through.

## Set up

1. `npm install`
2. Copy `.env.example` to `.env` and fill in `BETTER_AUTH_SECRET`
3. `npm run db:migrate`
4. `npm run dev`, then open http://localhost:3000/signup

You can also create an account from the terminal:
`npm run create-user -- you@example.com`

## Tests

`npm test` checks adding, editing, deleting and ordering cards, plus invitations,
assigning, comments, live updates and what each role can do. It uses a temporary database, so
your own boards aren't touched.

## Before going live

Anyone who can open the site can sign up, and emails are not verified yet, so
someone could sign up with another person's address and receive their invitations. Add
email verification once an email service is connected.

## Password reset

No email service is connected yet. In development, the reset link is printed in
the terminal running `npm run dev`. In production no link is sent or logged, so
connect an email service in `src/lib/auth.ts` before going live.
