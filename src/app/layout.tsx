import type { Metadata } from "next";
import { Suspense } from "react";
import { JetBrains_Mono, Space_Grotesk } from "next/font/google";
import { DynamicF1Background } from "@/components/DynamicF1Background";
import { Footer } from "@/components/Footer";
import { Navbar } from "@/components/Navbar";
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
  title: "F1 Stats Hub | Live Telemetry, Standings & Lap Analytics",
  description:
    "Modern Formula 1 statistics, championship standings, race calendars, lap time deltas, and top speed telemetry powered by the OpenF1 API.",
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
      <body className="bg-telemetry-grid relative flex min-h-full flex-col font-sans text-[#f4f5f7] selection:bg-[#e10600] selection:text-white">
        <DynamicF1Background />
        {/* Suspense boundary protects build when Navbar reads URL searchParams */}
        <Suspense fallback={<div className="h-16 border-b border-[#242936] bg-[#07080a]" />}>
          <Navbar />
        </Suspense>
        <main className="relative z-10 mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
          {children}
        </main>
        <Footer />
      </body>
    </html>
  );
}
