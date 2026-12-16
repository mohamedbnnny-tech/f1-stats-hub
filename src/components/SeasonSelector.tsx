"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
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
    // Reset session filter when changing season so a valid session for the new year is chosen
    next.delete("session");
    router.push(`${pathname}?${next.toString()}`);
  };

  return (
    <div
      className="inline-flex items-center gap-1 rounded-xl border border-[#242936] bg-[#101217] p-1"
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
            className={`rounded-lg px-3 py-1.5 font-mono text-xs font-semibold transition ${
              active
                ? "bg-[#e10600] text-white shadow-[0_0_14px_rgba(225,6,0,0.4)]"
                : "text-zinc-400 hover:bg-[#171a22] hover:text-white"
            }`}
          >
            {year}
          </button>
        );
      })}
    </div>
  );
}
