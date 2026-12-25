import type { Metadata, Viewport } from "next";
import "./globals.css";
import "./messenger.css";
import "./nexus-ui.css";
import "./nexus-premium.css";
import "./nexus-v2.css";
import "./nexus-glow.css";
import "./nexus-finish.css";
import "./nexus-visual-refresh.css";
import "./nexus-ultra-premium.css";
import "./nexus-interaction-system.css";
import "./nexus-dark-mode.css";
import LaunchSplash from "@/components/launch-splash";
import AppUpdateChecker from "@/components/app-update-checker";
import { ThemeInitializer } from "@/components/theme-preference";

export const metadata: Metadata = {
  title: { default: "NEXUS | Campus OS", template: "%s | NEXUS" },
  description: "A secure, intelligent operating system for university life.",
  applicationName: "NEXUS",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, statusBarStyle: "default", title: "NEXUS" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body><LaunchSplash /><AppUpdateChecker /><ThemeInitializer />{children}</body></html>;
}
