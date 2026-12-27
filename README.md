# Lineup

A Trello-style task board. The name is set in `src/lib/brand.ts`.

So far: sign up and log in with email and password, and reset a forgotten password.

## Set up

1. `npm install`
2. Copy `.env.example` to `.env` and fill in `BETTER_AUTH_SECRET`
3. `npm run db:migrate`
4. `npm run dev`, then open http://localhost:3000/signup

You can also create an account from the terminal:
`npm run create-user -- you@example.com`

## Before going live

Anyone who can open the site can sign up, and emails are not verified yet. Add
email verification once an email service is connected.

## Password reset

No email service is connected yet. In development, the reset link is printed in
the terminal running `npm run dev`. In production no link is sent or logged, so
connect an email service in `src/lib/auth.ts` before going live.
