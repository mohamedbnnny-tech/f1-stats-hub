import type { Metadata } from "next";
import { Suspense } from "react";
import { JetBrains_Mono, Space_Grotesk } from "next/font/google";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import "./globals.css";

const spaceGrotesk = Space_Grotesk({
  variable: "--font-space-grotesk",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "FormulaRank | Race Tracker, Live Telemetry & Standings",
  description:
    "FormulaRank Race Tracker — modern Formula 1 statistics, championship standings, race calendars, lap time deltas, and circuit telemetry powered by the OpenF1 API.",
  icons: {
    icon: "/assets/aistudio/image_5cab0cd6.png",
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
      className={`${spaceGrotesk.variable} ${jetbrainsMono.variable} dark h-full antialiased`}
    >
      <body className="bg-telemetry-grid flex min-h-full flex-col font-sans text-[#f4f5f7] selection:bg-[#e10600] selection:text-white">
        {/* Suspense boundary protects build when Navbar reads URL searchParams */}
        <Suspense fallback={<div className="h-16 border-b border-[#242936] bg-[#07080a]" />}>
          <Navbar />
        </Suspense>
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
          {children}
        </main>
        <Footer />
      </body>
    </html>
  );
}
