"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useState } from "react";
import { motion } from "framer-motion";
import { Menu, X } from "lucide-react";
import { FormulaRankLogo } from "@/components/FormulaRankLogo";

const NAV_ITEMS = [
  { href: "/", label: "Pit Wall" },
  { href: "/standings", label: "Standings" },
  { href: "/schedule", label: "Schedule" },
  { href: "/telemetry", label: "Telemetry" },
];

/**
 * Frosted obsidian three-zone navigation bar with animated Framer Motion
 * active route indicator and FormulaRank brand lockup.
 */
export function Navbar() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [mobileOpen, setMobileOpen] = useState(false);

  const currentYear = searchParams.get("year");
  const buildHref = (base: string) =>
    currentYear ? `${base}?year=${encodeURIComponent(currentYear)}` : base;

  return (
    <header className="sticky top-0 z-50 border-b border-white/[0.08] bg-[#050507]/85 backdrop-blur-xl">
      <div className="h-[2px] w-full bg-gradient-to-r from-[#e10600] via-[#ff3b30]/80 to-transparent" />

      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
        {/* Zone 1: Brand mark */}
        <Link
          href={buildHref("/")}
          className="flex shrink-0 items-center rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e10600]"
        >
          <FormulaRankLogo size="md" />
        </Link>

        {/* Zone 2: Clean single-line text navigation with Framer Motion indicator */}
        <nav
          className="hidden items-center gap-7 md:flex"
          aria-label="Main navigation"
        >
          {NAV_ITEMS.map(({ href, label }) => {
            const active =
              href === "/" ? pathname === "/" : pathname.startsWith(href);
            return (
              <Link
                key={href}
                href={buildHref(href)}
                className={`relative whitespace-nowrap shrink-0 py-1.5 text-sm font-medium transition-colors ${
                  active ? "text-white" : "text-zinc-400 hover:text-white"
                }`}
              >
                {label}
                {active && (
                  <motion.span
                    layoutId="navbar-active-underline"
                    transition={{ type: "spring", stiffness: 420, damping: 34 }}
                    className="absolute inset-x-0 -bottom-[2px] h-[2px] rounded-full bg-[#e10600] shadow-[0_0_12px_#e10600]"
                  />
                )}
              </Link>
            );
          })}
        </nav>

        {/* Zone 3: Primary CTA + Mobile drawer toggle */}
        <div className="flex shrink-0 items-center gap-3">
          <Link
            href={buildHref("/telemetry")}
            className="hidden whitespace-nowrap shrink-0 rounded-lg border border-[#e10600]/60 bg-[#e10600] px-4 py-2 text-xs font-semibold text-white shadow-[0_0_24px_-6px_rgba(225,6,0,0.8)] transition-all hover:bg-[#ff1b14] sm:inline-flex"
          >
            Cockpit Telemetry
          </Link>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-white/[0.1] bg-white/[0.04] text-zinc-300 transition-colors hover:border-white/25 hover:text-white md:hidden"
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
          className="border-t border-white/[0.08] bg-[#07080c]/95 px-4 py-3 backdrop-blur-xl md:hidden"
          aria-label="Mobile navigation"
        >
          <div className="flex flex-col divide-y divide-white/[0.06]">
            {NAV_ITEMS.map(({ href, label }) => {
              const active =
                href === "/" ? pathname === "/" : pathname.startsWith(href);
              return (
                <Link
                  key={href}
                  href={buildHref(href)}
                  onClick={() => setMobileOpen(false)}
                  className={`flex min-h-[44px] items-center justify-between px-2 py-2.5 text-sm font-medium transition-colors ${
                    active ? "text-white" : "text-zinc-400 hover:text-white"
                  }`}
                >
                  <span>{label}</span>
                  {active && (
                    <span className="h-1.5 w-1.5 rounded-full bg-[#e10600]" />
                  )}
                </Link>
              );
            })}
          </div>
        </nav>
      )}
    </header>
  );
}
