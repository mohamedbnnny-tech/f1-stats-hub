import Link from "next/link";
import { FormulaRankLogo } from "@/components/FormulaRankLogo";

/**
 * Luxury obsidian motorsport footer with FormulaRank vector lockup and OpenF1 attribution.
 */
export function Footer() {
  return (
    <footer className="mt-auto border-t border-white/[0.08] bg-[#050507]/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-6 text-xs text-zinc-400 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center gap-3">
          <FormulaRankLogo size="sm" showSubtitle />
          <span className="text-zinc-600" aria-hidden="true">·</span>
          <span>
            Live timing &amp; car telemetry powered by{" "}
            <a
              href="https://openf1.org"
              target="_blank"
              rel="noreferrer"
              className="font-medium text-zinc-200 underline decoration-[#e10600]/60 underline-offset-4 transition-colors hover:text-white"
            >
              OpenF1 API
            </a>
          </span>
        </div>

        <nav className="flex flex-wrap items-center gap-6" aria-label="Footer navigation">
          <Link href="/" className="whitespace-nowrap transition-colors hover:text-white">
            Pit Wall
          </Link>
          <Link href="/standings" className="whitespace-nowrap transition-colors hover:text-white">
            Standings
          </Link>
          <Link href="/schedule" className="whitespace-nowrap transition-colors hover:text-white">
            Schedule
          </Link>
          <Link href="/telemetry" className="whitespace-nowrap transition-colors hover:text-white">
            Telemetry
          </Link>
        </nav>
      </div>
    </footer>
  );
}
