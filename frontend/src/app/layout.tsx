import type { Metadata } from "next";
import { Inter } from "next/font/google";

import "./globals.css";

// next/font downloads the font at build time and serves it from this app:
// no request to Google from the User's browser, and no layout shift while it loads.
const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Job Tracker",
  description: "Track your job applications, interviews and notes.",
};

// The root layout wraps every page. It's a Server Component: it renders on the server
// and sends HTML, no JavaScript of its own.
export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={inter.variable}>
      <body>{children}</body>
    </html>
  );
}
