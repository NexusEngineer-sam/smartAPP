import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "CRYSTAL COLD WATER | Pure refreshment",
  description: "Order bottled drinking water from CRYSTAL COLD WATER COMPANY, Moshono, Arusha.",
  applicationName: "Crystal Customer"
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
