import Link from "next/link";
import { Suspense } from "react";
import {
  Activity,
  ArrowRight,
  Calendar,
  Flag,
  Flame,
  Gauge,
  Thermometer,
  Trophy,
  Wind,
  Zap,
} from "lucide-react";
import { DriverAvatar } from "@/components/DriverAvatar";
import { SeasonSelector } from "@/components/SeasonSelector";
import { SpeedComparisonChart } from "@/components/SpeedComparisonChart";
import { formatDateRange, formatLapTime } from "@/lib/formatters";
import { getOverviewData, parseSeasonYear } from "@/lib/openf1";

export const revalidate = 120;

interface HomePageProps {
  searchParams: Promise<{ year?: string }>;
}

/**
 * Pit Wall Overview Dashboard (App Router Server Component).
 * Aggregates latest session telemetry, championship leaders, top speeds,
 * and race schedule progress for the selected season.
 */
export default async function HomePage({ searchParams }: HomePageProps) {
  const params = await searchParams;
  const year = parseSeasonYear(params.year);
  const overview = await getOverviewData(year);

  const { standings, telemetryPreview, totalRounds, completedRounds, meetings } =
    overview;
  const leader = standings.drivers[0] ?? null;
  const constructorLeader = standings.constructors[0] ?? null;
  const latestMeeting = standings.meeting;
  const latestSession = standings.session;
  const topSpeed = telemetryPreview?.topSpeedRecord ?? null;
  const fastestLapDriver = telemetryPreview?.drivers.find((d) => d.bestLap !== null) ?? null;

  return (
    <div className="space-y-8">
      {/* Top header & season switcher */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-[#e10600]/40 bg-[#e10600]/10 px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-widest text-[#ff4d45]">
            <Flame className="h-3.5 w-3.5" />
            {year} FIA Formula 1 World Championship
          </div>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-white sm:text-4xl">
            Pit Wall Command Center
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Real-time championship standings, race weekend timetables, lap deltas, and speed trap telemetry.
          </p>
        </div>

        <Suspense fallback={null}>
          <SeasonSelector currentYear={year} />
        </Suspense>
      </div>

      {/* Hero Featured Grand Prix Banner */}
      <section className="relative overflow-hidden rounded-3xl border border-[#242936] bg-gradient-to-br from-[#13161f] via-[#0d1016] to-[#090a0e] p-6 shadow-2xl sm:p-8">
        <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-[#e10600]/15 blur-3xl" />

        <div className="relative grid gap-6 lg:grid-cols-[1.4fr_1fr] lg:items-center">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2.5 text-xs">
              <span className="rounded-md bg-[#e10600] px-2.5 py-1 font-mono font-bold uppercase tracking-wider text-white">
                Latest Grand Prix
              </span>
              {latestMeeting && (
                <span className="font-mono text-zinc-300">
                  {formatDateRange(latestMeeting.date_start, latestMeeting.date_end)}
                </span>
              )}
              {telemetryPreview?.weather && (
                <span className="inline-flex items-center gap-3 rounded-full border border-[#242936] bg-[#0a0c10] px-3 py-1 font-mono text-[11px] text-zinc-300">
                  <span className="inline-flex items-center gap-1">
                    <Thermometer className="h-3 w-3 text-[#e10600]" />
                    Track {telemetryPreview.weather.track_temperature.toFixed(1)}°C
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Wind className="h-3 w-3 text-sky-400" />
                    {telemetryPreview.weather.wind_speed.toFixed(1)} m/s
                  </span>
                </span>
              )}
            </div>

            <div>
              <h2 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
                {latestMeeting?.meeting_name ?? `${year} Season Telemetry`}
              </h2>
              <p className="mt-1 text-sm text-zinc-400">
                {latestMeeting
                  ? `${latestMeeting.meeting_official_name} · ${latestMeeting.circuit_short_name}, ${latestMeeting.country_name}`
                  : "Explore race sessions, lap telemetry, and top speed comparisons."}
              </p>
            </div>

            <div className="flex flex-wrap gap-3 pt-1">
              <Link
                href={
                  latestSession
                    ? `/telemetry?year=${year}&session=${latestSession.session_key}`
                    : `/telemetry?year=${year}`
                }
                className="inline-flex items-center gap-2 rounded-xl bg-[#e10600] px-4 py-2.5 text-sm font-semibold text-white shadow-[0_0_22px_rgba(225,6,0,0.4)] transition hover:bg-[#ff1e17]"
              >
                <Activity className="h-4 w-4" />
                Explore Session Telemetry
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href={`/schedule?year=${year}`}
                className="inline-flex items-center gap-2 rounded-xl border border-[#242936] bg-[#151821] px-4 py-2.5 text-sm font-semibold text-zinc-200 transition hover:border-zinc-500 hover:text-white"
              >
                <Calendar className="h-4 w-4 text-[#e10600]" />
                Full {year} Calendar
              </Link>
            </div>
          </div>

          {/* Circuit layout card */}
          <div className="flex flex-col items-center justify-center rounded-2xl border border-[#242936] bg-[#0a0c10]/90 p-5">
            {latestMeeting?.circuit_image ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={latestMeeting.circuit_image}
                alt={latestMeeting.circuit_short_name}
                className="h-36 w-full object-contain opacity-90 drop-shadow-[0_0_14px_rgba(225,6,0,0.2)]"
              />
            ) : (
              <Flag className="h-16 w-16 text-zinc-700" />
            )}
            <div className="mt-3 flex w-full items-center justify-between border-t border-[#1e2330] pt-3 text-xs">
              <span className="font-mono uppercase text-zinc-400">
                {latestMeeting?.circuit_short_name ?? "Circuit"}
              </span>
              {fastestLapDriver?.bestLap && (
                <span className="font-mono font-semibold text-purple-300 tabular-nums">
                  Best Lap {formatLapTime(fastestLapDriver.bestLap)} (
                  {fastestLapDriver.acronym})
                </span>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* 4 KPI Stat Cards */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-[#242936] bg-[#101217]/95 p-5">
          <div className="flex items-center justify-between text-xs uppercase tracking-wider text-zinc-400">
            <span>WDC Leader</span>
            <Trophy className="h-4 w-4 text-[#e10600]" />
          </div>
          {leader ? (
            <div className="mt-3 flex items-center gap-3">
              <DriverAvatar
                src={leader.headshotUrl}
                acronym={leader.acronym}
                fullName={leader.fullName}
                teamColour={leader.teamColour}
              />
              <div className="min-w-0">
                <div className="truncate text-base font-bold text-white">
                  {leader.fullName}
                </div>
                <div className="font-mono text-xs text-zinc-400">
                  {leader.teamName} ·{" "}
                  <span className="font-bold text-white tabular-nums">
                    {leader.points} PTS
                  </span>
                </div>
              </div>
            </div>
          ) : (
            <p className="mt-3 text-sm text-zinc-500">Standings unavailable for {year}</p>
          )}
        </div>

        <div className="rounded-2xl border border-[#242936] bg-[#101217]/95 p-5">
          <div className="flex items-center justify-between text-xs uppercase tracking-wider text-zinc-400">
            <span>WCC Leader</span>
            <Gauge className="h-4 w-4 text-[#e10600]" />
          </div>
          {constructorLeader ? (
            <div className="mt-3">
              <div className="flex items-center gap-2">
                <span
                  className="h-4 w-1.5 rounded-full"
                  style={{ backgroundColor: constructorLeader.teamColour }}
                />
                <span className="truncate text-lg font-bold text-white">
                  {constructorLeader.teamName}
                </span>
              </div>
              <div className="mt-1 font-mono text-xs text-zinc-400 tabular-nums">
                <span className="font-bold text-white">
                  {constructorLeader.points} PTS
                </span>{" "}
                · +{constructorLeader.pointsGained} last race
              </div>
            </div>
          ) : (
            <p className="mt-3 text-sm text-zinc-500">Constructor data unavailable</p>
          )}
        </div>

        <div className="rounded-2xl border border-[#242936] bg-[#101217]/95 p-5">
          <div className="flex items-center justify-between text-xs uppercase tracking-wider text-zinc-400">
            <span>Peak Speed Trap</span>
            <Zap className="h-4 w-4 text-[#e10600]" />
          </div>
          {topSpeed ? (
            <div className="mt-3">
              <div className="font-mono text-2xl font-bold text-white tabular-nums">
                {topSpeed.speed}{" "}
                <span className="text-sm font-normal text-zinc-400">km/h</span>
              </div>
              <div className="mt-1 flex items-center gap-2 font-mono text-xs text-zinc-400">
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: topSpeed.teamColour }}
                />
                <span>{topSpeed.acronym}</span>
                <span>· {latestMeeting?.circuit_short_name}</span>
              </div>
            </div>
          ) : (
            <p className="mt-3 text-sm text-zinc-500">No speed trap data</p>
          )}
        </div>

        <div className="rounded-2xl border border-[#242936] bg-[#101217]/95 p-5">
          <div className="flex items-center justify-between text-xs uppercase tracking-wider text-zinc-400">
            <span>Season Progress</span>
            <Calendar className="h-4 w-4 text-[#e10600]" />
          </div>
          <div className="mt-3">
            <div className="font-mono text-2xl font-bold text-white tabular-nums">
              {completedRounds}{" "}
              <span className="text-sm font-normal text-zinc-400">
                / {totalRounds} GPs
              </span>
            </div>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#1a1f2a]">
              <div
                className="h-full rounded-full bg-[#e10600]"
                style={{
                  width: `${
                    totalRounds > 0
                      ? Math.round((completedRounds / totalRounds) * 100)
                      : 0
                  }%`,
                }}
              />
            </div>
          </div>
        </div>
      </section>

      {/* Main Grid: Top 5 Standings + Speed Trap Preview */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Top 5 Drivers */}
        <section className="rounded-2xl border border-[#242936] bg-[#101217]/95 p-5 shadow-xl">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Trophy className="h-4 w-4 text-[#e10600]" />
              <h2 className="text-base font-bold uppercase tracking-wider text-white">
                Driver Standings Top 5
              </h2>
            </div>
            <Link
              href={`/standings?year=${year}`}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#e10600] hover:text-white"
            >
              Full Table <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {standings.drivers.length === 0 ? (
            <div className="flex h-52 items-center justify-center rounded-xl border border-dashed border-[#242936] px-4 text-center text-sm text-zinc-500">
              {standings.note ?? "No championship standings available."}
            </div>
          ) : (
            <div className="space-y-2.5">
              {standings.drivers.slice(0, 5).map((driver) => {
                const maxPts = standings.drivers[0]?.points || 1;
                const pct = Math.max(8, Math.round((driver.points / maxPts) * 100));
                return (
                  <div
                    key={driver.driverNumber}
                    className="flex items-center gap-3 rounded-xl border border-[#1e2330] bg-[#0b0d12] px-3.5 py-2.5"
                  >
                    <span className="w-6 font-mono text-sm font-bold text-zinc-400 tabular-nums">
                      P{driver.position}
                    </span>
                    <DriverAvatar
                      src={driver.headshotUrl}
                      acronym={driver.acronym}
                      fullName={driver.fullName}
                      teamColour={driver.teamColour}
                      size="sm"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-sm font-semibold text-white">
                          {driver.fullName}
                        </span>
                        <span className="font-mono text-sm font-bold text-white tabular-nums">
                          {driver.points}
                        </span>
                      </div>
                      <div className="mt-1 flex items-center gap-2">
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#191d27]">
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${pct}%`,
                              backgroundColor: driver.teamColour,
                            }}
                          />
                        </div>
                        <span className="font-mono text-[10px] text-zinc-400">
                          {driver.teamName}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Speed Comparison Preview */}
        {telemetryPreview ? (
          <SpeedComparisonChart drivers={telemetryPreview.drivers} compact />
        ) : (
          <section className="flex items-center justify-center rounded-2xl border border-[#242936] bg-[#101217]/95 p-8 text-sm text-zinc-500">
            Select a completed race session in Telemetry to view speed comparisons.
          </section>
        )}
      </div>

      {/* Recent & Upcoming Calendar Strip */}
      <section className="rounded-2xl border border-[#242936] bg-[#101217]/95 p-5 shadow-xl">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 text-[#e10600]" />
            <h2 className="text-base font-bold uppercase tracking-wider text-white">
              {year} Grand Prix Highlights
            </h2>
          </div>
          <Link
            href={`/schedule?year=${year}`}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#e10600] hover:text-white"
          >
            All {totalRounds} Rounds <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {meetings.slice(-4).map((meeting) => {
            const raceSession = meeting.sessions.find(
              (s) => s.session_name === "Race"
            );
            return (
              <Link
                key={meeting.meeting_key}
                href={
                  raceSession
                    ? `/telemetry?year=${year}&session=${raceSession.session_key}`
                    : `/schedule?year=${year}`
                }
                className="group rounded-xl border border-[#1f2432] bg-[#0b0d12] p-4 transition hover:border-[#e10600]/60 hover:bg-[#12151e]"
              >
                <div className="flex items-center justify-between text-[11px] font-mono text-zinc-400">
                  <span>{meeting.country_code}</span>
                  <span>{formatDateRange(meeting.date_start, meeting.date_end)}</span>
                </div>
                <div className="mt-2 truncate text-sm font-bold text-white group-hover:text-[#ff453d]">
                  {meeting.meeting_name}
                </div>
                <div className="mt-0.5 truncate text-xs text-zinc-400">
                  {meeting.circuit_short_name}
                </div>
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}
