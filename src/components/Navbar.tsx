"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useState } from "react";
import {
  Activity,
  Calendar,
  Gauge,
  Menu,
  Trophy,
  X,
} from "lucide-react";

const NAV_ITEMS = [
  { href: "/", label: "Pit Wall", icon: Gauge },
  { href: "/standings", label: "Standings", icon: Trophy },
  { href: "/schedule", label: "Schedule", icon: Calendar },
  { href: "/telemetry", label: "Live Telemetry", icon: Activity },
];

/**
 * Responsive dark racing header with F1 red accents and season query preservation.
 */
export function Navbar() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [mobileOpen, setMobileOpen] = useState(false);

  const currentYear = searchParams.get("year");
  const buildHref = (base: string) =>
    currentYear ? `${base}?year=${encodeURIComponent(currentYear)}` : base;

  return (
    <header className="sticky top-0 z-50 border-b border-[#242936] bg-[#07080a]/90 backdrop-blur-xl">
      {/* Top 2px iconic F1 racing red bar */}
      <div className="h-[2px] w-full bg-gradient-to-r from-[#e10600] via-[#ff3b30] to-transparent" />

      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* Brand mark */}
        <Link
          href={buildHref("/")}
          className="group flex items-center gap-3 focus:outline-none"
        >
          <div className="relative flex h-9 w-11 items-center justify-center overflow-hidden rounded-md border border-[#e10600]/60 bg-[#e10600]/15 shadow-[0_0_20px_rgba(225,6,0,0.25)] transition group-hover:bg-[#e10600]/25">
            <span className="font-mono text-sm font-black italic tracking-tighter text-white">
              F1
            </span>
            <span className="absolute right-0 top-0 h-full w-1 bg-[#e10600]" />
          </div>
          <div className="flex flex-col">
            <span className="text-sm font-bold uppercase tracking-[0.16em] text-white">
              Stats <span className="text-[#e10600]">Hub</span>
            </span>
            <span className="font-mono text-[10px] uppercase tracking-widest text-zinc-400">
              OpenF1 Telemetry
            </span>
          </div>
        </Link>

        {/* Desktop navigation */}
        <nav className="hidden items-center gap-1.5 md:flex" aria-label="Main navigation">
          {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
            const active =
              href === "/" ? pathname === "/" : pathname.startsWith(href);
            return (
              <Link
                key={href}
                href={buildHref(href)}
                className={`flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition ${
                  active
                    ? "border border-[#e10600]/50 bg-[#e10600]/15 text-white shadow-[0_0_16px_rgba(225,6,0,0.2)]"
                    : "border border-transparent text-zinc-400 hover:border-[#242936] hover:bg-[#101217] hover:text-white"
                }`}
              >
                <Icon
                  className={`h-4 w-4 ${active ? "text-[#e10600]" : "text-zinc-500"}`}
                />
                <span>{label}</span>
              </Link>
            );
          })}
        </nav>

        {/* Right live telemetry badge + mobile menu button */}
        <div className="flex items-center gap-3">
          <div className="hidden items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 sm:flex">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
            </span>
            <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-emerald-300">
              OpenF1 Feed
            </span>
          </div>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="inline-flex items-center justify-center rounded-lg border border-[#242936] bg-[#101217] p-2 text-zinc-300 hover:border-[#e10600]/50 hover:text-white md:hidden"
            aria-label="Toggle navigation menu"
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile navigation drawer */}
      {mobileOpen && (
        <nav
          className="border-t border-[#242936] bg-[#0b0d12] px-4 py-3 md:hidden"
          aria-label="Mobile navigation"
        >
          <div className="flex flex-col gap-1.5">
            {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
              const active =
                href === "/" ? pathname === "/" : pathname.startsWith(href);
              return (
                <Link
                  key={href}
                  href={buildHref(href)}
                  onClick={() => setMobileOpen(false)}
                  className={`flex items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium transition ${
                    active
                      ? "border border-[#e10600]/50 bg-[#e10600]/15 text-white"
                      : "text-zinc-400 hover:bg-[#171a22] hover:text-white"
                  }`}
                >
                  <Icon
                    className={`h-4 w-4 ${active ? "text-[#e10600]" : "text-zinc-500"}`}
                  />
                  <span>{label}</span>
                </Link>
              );
            })}
          </div>
        </nav>
      )}
    </header>
  );
}
