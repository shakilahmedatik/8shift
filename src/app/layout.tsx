import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import {
  Plus_Jakarta_Sans,
  Space_Grotesk,
  JetBrains_Mono,
} from "next/font/google";
import "./globals.css";
import { AppProvider } from "@/context/AppContext";
import { AppShell } from "@/components/AppShell";
import { PwaManager } from "@/components/PwaManager";

const plusJakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
});

const spaceGrotesk = Space_Grotesk({
  variable: "--font-space-grotesk",
  subsets: ["latin"],
  weight: ["600", "700"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
  weight: ["400", "600", "700"],
});

const SITE_URL = "https://8shift.shatik.me";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  applicationName: "8Shift",
  category: "fitness",
  title: {
    default: "8Shift — Multi-Stage Training, Strength & Transformation Tracker",
    template: "%s · 8Shift",
  },
  description:
    "Free adaptive workout PWA for every training stage and discipline: guided form cues, 1,500+ video & GIF exercise demos, interactive SVG muscle maps, smart gear swaps, and offline session logging.",
  keywords: [
    "8Shift",
    "free workout tracker",
    "strength training app",
    "hypertrophy split",
    "calisthenics tracker",
    "exercise library",
    "barbell plate calculator",
    "fitness PWA",
    "progressive overload",
    "1RM calculator",
    "SVG muscle map",
    "offline workout logger",
  ],
  authors: [{ name: "Shakil Ahmed Atik", url: "https://github.com/shakilahmedatik" }],
  creator: "Shakil Ahmed Atik",
  publisher: "8Shift",
  alternates: {
    canonical: "/",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: SITE_URL,
    siteName: "8Shift",
    title: "8Shift — Multi-Stage Training, Strength & Transformation Tracker",
    description:
      "Structured multi-stage training tracks, live video & GIF form demos, interactive SVG muscle maps, smart gear swaps, and offline-first workout tracking.",
    images: [
      {
        url: "/og-image.png",
        width: 1024,
        height: 608,
        alt: "8Shift Workout & Transformation Tracker",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "8Shift — Train Smarter at Every Stage",
    description:
      "Adaptive multi-stage workout tracker with 1,500+ video/GIF demos, SVG muscle maps, smart swaps, and offline logging.",
    images: ["/og-image.png"],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "8Shift",
  },
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/icons/favicon-32x32.png", type: "image/png", sizes: "32x32" },
      { url: "/icons/icon-192.png", type: "image/png", sizes: "192x192" },
    ],
    apple: "/apple-icon.png",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  themeColor: "#0A0A0C",
};

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: "8Shift",
  url: SITE_URL,
  applicationCategory: "HealthApplication",
  operatingSystem: "Any",
  offers: {
    "@type": "Offer",
    price: "0",
    priceCurrency: "USD",
  },
  description:
    "Free adaptive multi-stage strength, hypertrophy, calisthenics, and conditioning workout PWA with 1,500+ HD video/GIF exercise demos, interactive SVG muscle maps, smart swaps, and offline-first logging.",
  author: {
    "@type": "Person",
    name: "Shakil Ahmed Atik",
    url: "https://github.com/shakilahmedatik",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${plusJakarta.variable} ${spaceGrotesk.variable} ${jetbrainsMono.variable} dark h-full antialiased`}
    >
      <body className="min-h-full bg-[#0A0A0C] text-zinc-100">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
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
