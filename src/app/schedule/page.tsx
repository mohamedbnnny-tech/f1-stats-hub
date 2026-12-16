import { Suspense } from "react";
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
      <div className="flex flex-col gap-4 border-b border-white/[0.08] pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-2xl">
          <p className="font-mono text-xs font-bold uppercase tracking-widest text-[#ff4d45]">
            Grand Prix Calendar
          </p>
          <h1
            className="mt-1.5 text-4xl font-extrabold uppercase tracking-tight text-white sm:text-5xl"
            style={{
              fontFamily: "var(--font-display), sans-serif",
              textWrap: "balance",
            }}
          >
            {year} Formula 1 Schedule
          </h1>
          <p className="mt-1.5 text-sm text-zinc-400">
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
