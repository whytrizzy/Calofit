import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "CaloFit — Minimalist AI Calorie Tracker",
  description: "Log your daily meals in natural language. Instant, AI-powered parsing, strict privacy, and Telegram bot feedback loop.",
  keywords: ["calorie tracker", "ai calorie", "food tracker", "minimalist calorie", "calofit"],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-[var(--background)] text-[var(--foreground)] selection:bg-accent selection:text-white flex flex-col">
        {children}
      </body>
    </html>
  );
}
