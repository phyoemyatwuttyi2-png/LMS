import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { AuthSessionProvider } from "@/components/providers/session-provider";
import PerfMonitorClient from "@/components/perf/PerfMonitorClient";
import { FeedbackProvider } from "@/components/ui/feedback-context";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Skylark LMS",
  description: "Leave Management System",
  viewport: "width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no",
  themeColor: "#1f2937",
  manifest: "/manifest.json",
  icons: [
    { rel: "icon", url: "/sl.jpg" },
    { rel: "apple-touch-icon", url: "/sl.jpg" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className={inter.className}>
        <AuthSessionProvider>
          <PerfMonitorClient />
          {/* Global feedback provider for consistent success/error dialogs */}
          <FeedbackProvider>{children}</FeedbackProvider>
        </AuthSessionProvider>
      </body>
    </html>
  );
}
