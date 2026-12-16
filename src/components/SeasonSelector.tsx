"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import { SUPPORTED_SEASONS } from "@/lib/formatters";

interface SeasonSelectorProps {
  currentYear: number;
}

/**
 * Interactive season switcher (2023–2026) synced with the URL `?year=` query param.
 */
export function SeasonSelector({ currentYear }: SeasonSelectorProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const handleSelect = (year: number) => {
    const next = new URLSearchParams(searchParams.toString());
    next.set("year", String(year));
    next.delete("session");
    router.push(`${pathname}?${next.toString()}`);
  };

  return (
    <div
      className="hud-glass inline-flex shrink-0 items-center gap-1 rounded-xl p-1"
      role="group"
      aria-label="Select Formula 1 season"
    >
      {SUPPORTED_SEASONS.map((year) => {
        const active = year === currentYear;
        return (
          <button
            key={year}
            type="button"
            onClick={() => handleSelect(year)}
            className={`relative min-h-[36px] whitespace-nowrap shrink-0 rounded-lg px-3.5 py-1.5 font-mono text-xs font-semibold transition-colors ${
              active ? "text-white" : "text-zinc-400 hover:text-white"
            }`}
          >
            {active && (
              <motion.span
                layoutId="season-active-pill"
                className="absolute inset-0 rounded-lg bg-[#e10600] shadow-[0_0_16px_-4px_rgba(225,6,0,0.75)]"
                transition={{ type: "spring", stiffness: 380, damping: 30 }}
              />
            )}
            <span className="relative z-10">{year}</span>
          </button>
        );
      })}
    </div>
  );
}
