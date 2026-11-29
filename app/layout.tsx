import type { Metadata, Viewport } from "next";
import "./globals.css";
import LaunchSplash from "@/components/launch-splash";
import AppUpdateChecker from "@/components/app-update-checker";

export const metadata: Metadata = {
  title: { default: "SAMWEL CAMPUS OS", template: "%s | SAMWEL CAMPUS OS" },
  description: "A secure, intelligent operating system for university life.",
  applicationName: "SAMWEL CAMPUS OS",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, statusBarStyle: "default", title: "Campus OS" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body><LaunchSplash /><AppUpdateChecker />{children}</body></html>;
}
