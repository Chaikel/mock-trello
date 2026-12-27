import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { db } from "@/lib/db";
import { MAX_PASSWORD_LENGTH, MIN_PASSWORD_LENGTH } from "@/lib/password";

export const auth = betterAuth({
  database: prismaAdapter(db, { provider: "sqlite" }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: MIN_PASSWORD_LENGTH,
    maxPasswordLength: MAX_PASSWORD_LENGTH,
    resetPasswordTokenExpiresIn: 60 * 60,
    revokeSessionsOnPasswordReset: true,
    sendResetPassword: async ({ user, url }) => {
      // Reset links must never reach production logs. Don't throw here either:
      // an error only for real accounts would reveal which emails exist.
      if (process.env.NODE_ENV === "production") {
        console.error("Password reset email not sent: no email service is set up.");
        return;
      }
      console.log(`\nPassword reset link for ${user.email}:\n${url}\n`);
    },
  },
  rateLimit: {
    // On by default only in production. Password reset requests keep the
    // library's built-in limit of 3 per minute.
    enabled: true,
    customRules: {
      "/sign-in/email": { window: 60, max: 5 },
      "/sign-up/email": { window: 60, max: 5 },
    },
  },
});
