import { Suspense } from "react";
import { SeasonSelector } from "@/components/SeasonSelector";
import { StandingsClient } from "@/components/StandingsClient";
import { getStandingsData, parseSeasonYear } from "@/lib/openf1";

export const revalidate = 180;

interface StandingsPageProps {
  searchParams: Promise<{ year?: string }>;
}

/**
 * Championship Standings route displaying Drivers and Constructors rankings.
 */
export default async function StandingsPage({ searchParams }: StandingsPageProps) {
  const params = await searchParams;
  const year = parseSeasonYear(params.year);
  const data = await getStandingsData(year);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 border-b border-white/[0.08] pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-2xl">
          <p className="font-mono text-xs font-bold uppercase tracking-widest text-[#ff4d45]">
            Championship Classification
          </p>
          <h1
            className="mt-1.5 text-4xl font-extrabold uppercase tracking-tight text-white sm:text-5xl"
            style={{
              fontFamily: "var(--font-display), sans-serif",
              textWrap: "balance",
            }}
          >
            {year} World Championship Standings
          </h1>
          <p className="mt-1.5 text-sm text-zinc-400">
            {data.meeting
              ? `Updated after ${data.meeting.meeting_name} · ${data.meeting.circuit_short_name}`
              : "Season driver and constructor championship totals."}
          </p>
        </div>

        <Suspense fallback={null}>
          <SeasonSelector currentYear={year} />
        </Suspense>
      </div>

      <StandingsClient
        year={year}
        drivers={data.drivers}
        constructors={data.constructors}
        note={data.note}
      />
    </div>
  );
}
