import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { AppProvider } from "@/context/AppContext";
import { AppShell } from "@/components/AppShell";
import { PwaManager } from "@/components/PwaManager";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL("https://8shift.vercel.app"),
  applicationName: "8Shift",
  title: {
    default: "8Shift — Multi-Stage Training, Strength & Transformation Tracker",
    template: "%s · 8Shift",
  },
  description:
    "Adaptive workout PWA for every training stage and discipline: guided form cues, 1,500+ video & GIF exercise demos, interactive SVG muscle maps, smart swaps, and offline session logging.",
  keywords: [
    "8Shift",
    "workout tracker",
    "strength training app",
    "hypertrophy split",
    "calisthenics tracker",
    "exercise library",
    "barbell plate calculator",
    "fitness PWA",
    "progressive overload",
    "1RM calculator",
  ],
  authors: [{ name: "Shakil Ahmed Atik", url: "https://github.com/shakilahmedatik" }],
  creator: "Shakil Ahmed Atik",
  openGraph: {
    type: "website",
    url: "https://8shift.vercel.app",
    siteName: "8Shift",
    title: "8Shift — Multi-Stage Training, Strength & Transformation Tracker",
    description:
      "Structured multi-stage training tracks, live video & GIF form demos, interactive SVG muscle maps, smart gear swaps, and offline-first workout tracking.",
    images: [
      {
        url: "/icons/icon-512.png",
        width: 512,
        height: 512,
        alt: "8Shift Workout & Transformation Tracker",
      },
    ],
  },
  twitter: {
    card: "summary",
    title: "8Shift — Train Smarter at Every Stage",
    description:
      "Adaptive multi-stage workout tracker with 1,500+ video/GIF demos, SVG muscle maps, smart swaps, and offline logging.",
    images: ["/icons/icon-512.png"],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "8Shift",
  },
  icons: {
    apple: "/icons/icon-192.png",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  themeColor: "#0A0A0C",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} dark h-full antialiased`}
    >
      <body className="min-h-full bg-[#0A0A0C] text-zinc-100">
        <PwaManager />
        <AppProvider>
          <Suspense fallback={<div className="min-h-screen bg-[#0A0A0C]" />}>
            <AppShell>{children}</AppShell>
          </Suspense>
        </AppProvider>
      </body>
    </html>
  );
}
