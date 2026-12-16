import { Suspense } from "react";
import { Activity } from "lucide-react";
import { SeasonSelector } from "@/components/SeasonSelector";
import { TelemetryWorkspace } from "@/components/TelemetryWorkspace";
import {
  getLatestRaceSession,
  getScheduleData,
  getSessionTelemetryData,
  parseSeasonYear,
} from "@/lib/openf1";

export const revalidate = 60;

interface TelemetryPageProps {
  searchParams: Promise<{ year?: string; session?: string }>;
}

/**
 * Live Telemetry, Lap Times, Sector Splits & Top Speed Comparison route.
 */
export default async function TelemetryPage({ searchParams }: TelemetryPageProps) {
  const params = await searchParams;
  const year = parseSeasonYear(params.year);

  const [schedule, fallbackSession] = await Promise.all([
    getScheduleData(year),
    getLatestRaceSession(year),
  ]);

  const requestedKey = Number(params.session);
  const targetSessionKey =
    Number.isInteger(requestedKey) && requestedKey > 0
      ? requestedKey
      : fallbackSession?.session_key ?? 0;

  const initialBundle =
    targetSessionKey > 0
      ? await getSessionTelemetryData(targetSessionKey)
      : {
          session: null,
          meeting: null,
          weather: null,
          raceControl: [],
          overallBestLap: null,
          overallBestS1: null,
          overallBestS2: null,
          overallBestS3: null,
          topSpeedRecord: null,
          drivers: [],
          fetchedAt: new Date(schedule.serverNowMs).toISOString(),
        };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="inline-flex items-center gap-2 font-mono text-xs font-semibold uppercase tracking-widest text-[#e10600]">
            <Activity className="h-4 w-4" />
            Live Timing & Car Telemetry
          </div>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-white">
            {initialBundle.meeting?.meeting_name ?? `${year} Telemetry Hub`}
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            {initialBundle.session
              ? `${initialBundle.session.session_name} · ${initialBundle.session.circuit_short_name}, ${initialBundle.session.country_name}`
              : "Compare lap times, sector splits, speed traps, and car telemetry traces."}
          </p>
        </div>

        <Suspense fallback={null}>
          <SeasonSelector currentYear={year} />
        </Suspense>
      </div>

      <TelemetryWorkspace
        year={year}
        meetings={schedule.meetings}
        initialBundle={initialBundle}
        serverNowMs={schedule.serverNowMs}
      />
    </div>
  );
}
