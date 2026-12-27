import type { Metadata } from "next";
import Link from "next/link";
import { AuthScreen } from "@/components/auth-screen";
import { textLink } from "@/components/ui";
import { ResetPasswordForm } from "./reset-password-form";

// The reset token is in this page's URL, so never pass the URL to other sites.
export const metadata: Metadata = { title: "New password", referrer: "no-referrer" };

// The page depends on the link that was opened, so render it per request.
export const instant = false;

export default async function ResetPasswordPage({ searchParams }: PageProps<"/reset-password">) {
  const { token } = await searchParams;

  if (typeof token !== "string" || !token) {
    return (
      <AuthScreen title="Link expired">
        <p className="leading-relaxed">
          This reset link has expired or was already used.{" "}
          <Link href="/forgot-password" className={textLink}>
            Get a new link
          </Link>
        </p>
      </AuthScreen>
    );
  }

  return (
    <AuthScreen title="New password">
      <ResetPasswordForm token={token} />
    </AuthScreen>
  );
}
