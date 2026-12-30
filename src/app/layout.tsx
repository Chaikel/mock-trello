import type { Metadata } from "next";
import { Schibsted_Grotesk } from "next/font/google";
import { APP_NAME } from "@/lib/brand";
import "./globals.css";

const schibsted = Schibsted_Grotesk({ variable: "--font-schibsted", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: APP_NAME, template: `%s | ${APP_NAME}` },
  description: `${APP_NAME}, a simple task board`,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${schibsted.variable} antialiased`}>
      <body className="font-sans">{children}</body>
    </html>
  );
}
