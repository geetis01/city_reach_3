import type { Metadata } from "next";
import { cookies } from "next/headers";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "City Reach", template: "%s · City Reach" },
  description: "City Reach — organize local Facebook groups and pages and plan your posts.",
  robots: { index: false, follow: false },
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const theme = (await cookies()).get("cr_theme")?.value ?? "dark";
  const cls = theme === "light" ? "" : theme === "system" ? "" : "dark";
  return (
    <html lang="en" className={`${GeistSans.variable} ${GeistMono.variable} ${cls}`} suppressHydrationWarning>
      <head>
        {theme === "system" ? (
          <script dangerouslySetInnerHTML={{ __html: "if(matchMedia('(prefers-color-scheme: dark)').matches)document.documentElement.classList.add('dark')" }} />
        ) : null}
      </head>
      <body>{children}</body>
    </html>
  );
}
