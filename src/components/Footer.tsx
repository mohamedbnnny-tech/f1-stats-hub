import Link from "next/link";

/**
 * Dark motorsport footer with OpenF1 attribution and quick navigation.
 */
export function Footer() {
  return (
    <footer className="mt-auto border-t border-[#242936] bg-[#090b0f]/95">
      <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-6 text-xs text-zinc-400 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex h-8 w-10 shrink-0 items-center justify-center overflow-hidden rounded-md border border-white/15 bg-white">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/assets/aistudio/image_5cab0cd6.png"
              alt="FormulaRank Race Tracker logo"
              className="h-full w-full scale-[1.45] object-contain"
            />
          </div>
          <span className="font-semibold tracking-tight text-zinc-200">
            Formula<span className="text-[#e10600]">Rank</span>
          </span>
          <span className="text-zinc-600">•</span>
          <span>
            Powered by{" "}
            <a
              href="https://openf1.org"
              target="_blank"
              rel="noreferrer"
              className="font-medium text-zinc-200 underline decoration-[#e10600]/60 underline-offset-4 hover:text-white"
            >
              OpenF1 API
            </a>{" "}
            (2023–2026 F1 timing & telemetry)
          </span>
        </div>

        <div className="flex items-center gap-5">
          <Link href="/" className="hover:text-white">
            Pit Wall
          </Link>
          <Link href="/standings" className="hover:text-white">
            Standings
          </Link>
          <Link href="/schedule" className="hover:text-white">
            Schedule
          </Link>
          <Link href="/telemetry" className="hover:text-white">
            Telemetry
          </Link>
        </div>
      </div>
    </footer>
  );
}
