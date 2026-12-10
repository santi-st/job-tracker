import type { Metadata } from "next";
import { Inter } from "next/font/google";

import { AppProviders } from "@/components/AppProviders";

import "./globals.css";

// next/font downloads the font at build time and serves it from this app:
// no request to Google from the User's browser, and no layout shift while it loads.
const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Job Tracker",
  description: "Track your job applications, interviews and notes.",
};

// The root layout wraps every page. It's a Server Component; AppProviders is a Client
// Component (MUI's theme), but the pages passed through it as children stay on the server.
export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={inter.variable}>
      <body>
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
