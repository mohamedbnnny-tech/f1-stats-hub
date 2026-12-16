import { Suspense } from "react";
import { Calendar } from "lucide-react";
import { ScheduleClient } from "@/components/ScheduleClient";
import { SeasonSelector } from "@/components/SeasonSelector";
import { getScheduleData, parseSeasonYear } from "@/lib/openf1";

export const revalidate = 300;

interface SchedulePageProps {
  searchParams: Promise<{ year?: string }>;
}

/**
 * Season Race Schedule & Session Explorer route.
 */
export default async function SchedulePage({ searchParams }: SchedulePageProps) {
  const params = await searchParams;
  const year = parseSeasonYear(params.year);
  const schedule = await getScheduleData(year);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="inline-flex items-center gap-2 font-mono text-xs font-semibold uppercase tracking-widest text-[#e10600]">
            <Calendar className="h-4 w-4" />
            Grand Prix Calendar
          </div>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-white">
            {year} Formula 1 Schedule
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Browse all race weekends, circuit layouts, and jump straight into any session&apos;s telemetry.
          </p>
        </div>

        <Suspense fallback={null}>
          <SeasonSelector currentYear={year} />
        </Suspense>
      </div>

      <ScheduleClient
        year={year}
        meetings={schedule.meetings}
        serverNowMs={schedule.serverNowMs}
      />
    </div>
  );
}
