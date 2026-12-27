// Creates an account: npm run create-user -- you@example.com
import "dotenv/config";
import { createInterface } from "node:readline";
import { Writable } from "node:stream";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { MAX_PASSWORD_LENGTH, MIN_PASSWORD_LENGTH } from "@/lib/password";

function askHidden(question: string) {
  process.stdout.write(question);
  const silent = new Writable({ write: (_chunk, _encoding, done) => done() });
  const rl = createInterface({
    input: process.stdin,
    output: silent,
    terminal: process.stdin.isTTY,
  });
  return new Promise<string>((resolve) => {
    let answer = "";
    rl.once("line", (line) => {
      answer = line;
      rl.close();
    });
    rl.once("close", () => {
      process.stdout.write("\n");
      resolve(answer);
    });
  });
}

async function main() {
  const email = process.argv[2]?.trim().toLowerCase();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error("Usage: npm run create-user -- you@example.com");
  }

  const { internalAdapter, password } = await auth.$context;
  if (await internalAdapter.findUserByEmail(email)) {
    throw new Error(`${email} already has an account.`);
  }

  const plain = await askHidden(`Password (at least ${MIN_PASSWORD_LENGTH} characters, hidden while you type): `);
  if (plain.length < MIN_PASSWORD_LENGTH || plain.length > MAX_PASSWORD_LENGTH) {
    throw new Error(`Use ${MIN_PASSWORD_LENGTH} to ${MAX_PASSWORD_LENGTH} characters.`);
  }

  const hash = await password.hash(plain);
  const user = await internalAdapter.createUser(
    { email, name: email.split("@")[0] },
    { method: "email-password" },
  );
  await internalAdapter.linkAccount({
    userId: user.id,
    accountId: user.id,
    providerId: "credential",
    password: hash,
  });
  console.log(`Account created for ${email}.`);
}

main()
  .catch((error: Error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
