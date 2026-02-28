import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "DiSCa Digital Scribe",
  description: "Research consultation recording tool for the DiSCa study",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="antialiased bg-slate-50 text-slate-900">{children}</body>
    </html>
  );
}
