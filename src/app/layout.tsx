import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "QRVault — Your digital world, one scan away", template: "%s · QRVault" },
  description: "Create dynamic QR codes for links, files and profiles, change where they point at any time, and measure scans.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
