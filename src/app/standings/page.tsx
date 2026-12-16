import { Suspense } from "react";
import { Trophy } from "lucide-react";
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
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="inline-flex items-center gap-2 font-mono text-xs font-semibold uppercase tracking-widest text-[#e10600]">
            <Trophy className="h-4 w-4" />
            Championship Classification
          </div>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-white">
            {year} F1 World Standings
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            {data.meeting
              ? `Updated after ${data.meeting.meeting_name} (${data.meeting.circuit_short_name})`
              : `Season driver and constructor championship totals`}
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
