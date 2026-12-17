import type { Metadata, Viewport } from "next";
import { DM_Sans, Manrope } from "next/font/google";
import { RegisterSW } from "@/components/register-sw";
import "./globals.css";

const display = Manrope({ subsets: ["latin"], weight: ["600", "700", "800"], variable: "--font-display", display: "swap" });
const body = DM_Sans({ subsets: ["latin"], variable: "--font-body", display: "swap" });

export const metadata: Metadata = {
  title: { default: "QRVault — Your digital world, one scan away", template: "%s · QRVault" },
  applicationName: "QRVault",
  appleWebApp: { capable: true, title: "QRVault", statusBarStyle: "default" },
  icons: { icon: "/icon.svg", apple: "/icons/apple-touch-icon.png" },
  description: "Create dynamic QR codes for links, files and profiles, change where they point at any time, and measure scans.",
};
export const viewport: Viewport = { themeColor: "#2445E8" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable}`}>
      <body>
        {children}
        <RegisterSW />
      </body>
    </html>
  );
}
