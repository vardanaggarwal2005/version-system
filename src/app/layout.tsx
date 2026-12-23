import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Figtree } from "next/font/google";
import { Toaster } from "@/components/ui/sonner";
import "./globals.css";

const body = Figtree({ variable: "--font-sans", subsets: ["latin"] });
const display = Bricolage_Grotesque({ variable: "--font-display", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "App versions",
  description: "Manage the app update prompt",
  robots: { index: false, follow: false },
};

// "cover" lets the bottom tabs clear the home indicator on notched phones.
export const viewport: Viewport = { themeColor: "#ffffff", viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${body.variable} ${display.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col bg-background font-sans">
        {children}
        <Toaster theme="light" richColors closeButton position="top-right" />
      </body>
    </html>
  );
}
