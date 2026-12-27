import type { Metadata } from "next";
import { AuthScreen } from "@/components/auth-screen";
import { ForgotPasswordForm } from "./forgot-password-form";

export const metadata: Metadata = { title: "Forgot password" };

export default function ForgotPasswordPage() {
  return (
    <AuthScreen title="Forgot password">
      <ForgotPasswordForm />
    </AuthScreen>
  );
}
