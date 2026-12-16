import type { Metadata } from "next";
import { Suspense } from "react";
import {
  Barlow_Condensed,
  JetBrains_Mono,
  Plus_Jakarta_Sans,
} from "next/font/google";
import { Footer } from "@/components/Footer";
import { MotionRoot } from "@/components/MotionPrimitives";
import { Navbar } from "@/components/Navbar";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  variable: "--font-plus-jakarta",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const barlowCondensed = Barlow_Condensed({
  variable: "--font-barlow-condensed",
  subsets: ["latin"],
  weight: ["600", "700", "800"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "FormulaRank | Race Tracker, Live Telemetry & Standings",
  description:
    "FormulaRank Race Tracker — luxury Formula 1 cockpit telemetry, live championship standings, interactive circuit maps, and race calendars powered by OpenF1.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${plusJakarta.variable} ${barlowCondensed.variable} ${jetbrainsMono.variable} dark h-full antialiased`}
    >
      <body className="bg-carbon-obsidian flex min-h-full flex-col font-sans text-[#f4f5f7] selection:bg-[#e10600] selection:text-white">
        <MotionRoot>
          <Suspense
            fallback={
              <div className="h-16 border-b border-white/[0.08] bg-[#050507]" />
            }
          >
            <Navbar />
          </Suspense>
          <main className="mx-auto w-full max-w-7xl flex-1 px-4 pb-12 pt-6 sm:px-6 lg:px-8">
            {children}
          </main>
          <Footer />
        </MotionRoot>
      </body>
    </html>
  );
}
