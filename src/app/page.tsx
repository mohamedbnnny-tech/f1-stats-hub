import Link from "next/link";
import { ArrowRight, Calendar, Gauge, Trophy, Zap } from "lucide-react";
import { CinematicHeroSection } from "@/components/CinematicHeroSection";
import { DriverAvatar } from "@/components/DriverAvatar";
import { CockpitReveal, HudCard } from "@/components/MotionPrimitives";
import { SpeedComparisonChart } from "@/components/SpeedComparisonChart";
import { formatDateRange } from "@/lib/formatters";
import { getOverviewData, parseSeasonYear } from "@/lib/openf1";

export const revalidate = 120;

interface HomePageProps {
  searchParams: Promise<{ year?: string }>;
}

/**
 * FormulaRank Pit Wall Overview (App Router Server Component).
 * Combines a full-viewport cinematic telemetry hero with live Grand Prix countdown,
 * key championship KPIs, driver spotlight cards, speed trap telemetry, and calendar highlights.
 */
export default async function HomePage({ searchParams }: HomePageProps) {
  const params = await searchParams;
  const year = parseSeasonYear(params.year);
  const overview = await getOverviewData(year);

  const {
    serverNowMs,
    standings,
    telemetryPreview,
    circuitMapPreview,
    nextGrandPrix,
    totalRounds,
    completedRounds,
    meetings,
  } = overview;
  const leader = standings.drivers[0] ?? null;
  const constructorLeader = standings.constructors[0] ?? null;
  const latestMeeting = standings.meeting;
  const latestSession = standings.session;
  const topSpeed = telemetryPreview?.topSpeedRecord ?? null;
  const fastestLapDriver =
    telemetryPreview?.drivers.find((d) => d.bestLap !== null) ?? null;
  const progressPct =
    totalRounds > 0 ? Math.round((completedRounds / totalRounds) * 100) : 0;

  return (
    <div className="space-y-8">
      {/* Full-Viewport Cinematic Motorsport Hero */}
      <CinematicHeroSection
        year={year}
        serverNowMs={serverNowMs}
        nextGrandPrix={nextGrandPrix}
        latestMeeting={latestMeeting}
        latestSessionKey={latestSession?.session_key ?? null}
        weather={
          telemetryPreview?.weather
            ? {
                track_temperature: telemetryPreview.weather.track_temperature,
                wind_speed: telemetryPreview.weather.wind_speed,
              }
            : null
        }
        circuitMapPreview={circuitMapPreview}
        fastestLapAcronym={fastestLapDriver?.acronym}
        fastestLapDuration={fastestLapDriver?.bestLap}
        fastestLapTeamColour={fastestLapDriver?.teamColour}
        sectorSplits={
          fastestLapDriver
            ? {
                s1: fastestLapDriver.bestS1,
                s2: fastestLapDriver.bestS2,
                s3: fastestLapDriver.bestS3,
              }
            : null
        }
      />

      {/* Frosted Cockpit HUD 4-Column KPI Strip */}
      <CockpitReveal>
        <section
          aria-label="Season key metrics"
          className="hud-glass grid gap-px overflow-hidden rounded-2xl bg-white/[0.06] sm:grid-cols-2 lg:grid-cols-4"
        >
          <div className="relative flex flex-col justify-between bg-[#07090e]/92 p-5">
            <div className="flex items-center justify-between font-mono text-[11px] uppercase tracking-wider text-zinc-400">
              <span>WDC Leader</span>
              <Trophy className="h-4 w-4 text-[#e10600]" />
            </div>
            {leader ? (
              <div className="mt-4 flex items-center gap-3">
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
                  <div className="font-mono text-xs text-zinc-400 tabular-nums">
                    {leader.teamName} ·{" "}
                    <span className="font-semibold text-white">
                      {leader.points} PTS
                    </span>
                  </div>
                </div>
              </div>
            ) : (
              <p className="mt-4 text-sm text-zinc-500">
                Standings unavailable for {year}
              </p>
            )}
          </div>

          <div className="relative flex flex-col justify-between bg-[#07090e]/92 p-5">
            <div className="flex items-center justify-between font-mono text-[11px] uppercase tracking-wider text-zinc-400">
              <span>WCC Leader</span>
              <Gauge className="h-4 w-4 text-[#e10600]" />
            </div>
            {constructorLeader ? (
              <div className="mt-4">
                <div className="flex items-center gap-2">
                  <span
                    className="h-3.5 w-1 shrink-0 rounded-full"
                    style={{
                      backgroundColor: constructorLeader.teamColour,
                      boxShadow: `0 0 10px ${constructorLeader.teamColour}`,
                    }}
                  />
                  <span className="truncate text-lg font-bold text-white">
                    {constructorLeader.teamName}
                  </span>
                </div>
                <div className="mt-1 font-mono text-xs text-zinc-400 tabular-nums">
                  <span className="font-semibold text-white">
                    {constructorLeader.points} PTS
                  </span>{" "}
                  · +{constructorLeader.pointsGained} last race
                </div>
              </div>
            ) : (
              <p className="mt-4 text-sm text-zinc-500">
                Constructor data unavailable
              </p>
            )}
          </div>

          <div className="relative flex flex-col justify-between bg-[#07090e]/92 p-5">
            <div className="flex items-center justify-between font-mono text-[11px] uppercase tracking-wider text-zinc-400">
              <span>Peak Speed Trap</span>
              <Zap className="h-4 w-4 text-[#e10600]" />
            </div>
            {topSpeed ? (
              <div className="mt-4">
                <div className="font-mono text-2xl font-bold text-white tabular-nums">
                  {topSpeed.speed}{" "}
                  <span className="text-xs font-normal text-zinc-400">km/h</span>
                </div>
                <div className="mt-1 flex items-center gap-2 font-mono text-xs text-zinc-400">
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{
                      backgroundColor: topSpeed.teamColour,
                      boxShadow: `0 0 8px ${topSpeed.teamColour}`,
                    }}
                  />
                  <span>{topSpeed.acronym}</span>
                  <span className="text-zinc-600" aria-hidden="true">·</span>
                  <span className="truncate">{latestMeeting?.circuit_short_name}</span>
                </div>
              </div>
            ) : (
              <p className="mt-4 text-sm text-zinc-500">No speed trap data</p>
            )}
          </div>

          <div className="relative flex flex-col justify-between bg-[#07090e]/92 p-5">
            <div className="flex items-center justify-between font-mono text-[11px] uppercase tracking-wider text-zinc-400">
              <span>Season Progress</span>
              <Calendar className="h-4 w-4 text-[#e10600]" />
            </div>
            <div className="mt-4">
              <div className="flex items-baseline justify-between font-mono tabular-nums">
                <span className="text-2xl font-bold text-white">
                  {completedRounds}{" "}
                  <span className="text-xs font-normal text-zinc-400">
                    / {totalRounds} GPs
                  </span>
                </span>
                <span className="text-xs text-zinc-400">{progressPct}%</span>
              </div>
              <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
                <div
                  className="h-full rounded-full bg-[#e10600] shadow-[0_0_12px_#e10600]"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>
          </div>
        </section>
      </CockpitReveal>

      {/* Main Grid: Driver Spotlight Cards + Speed Trap Telemetry */}
      <div className="grid gap-6 lg:grid-cols-2 lg:items-stretch">
        {/* Top 5 Driver Spotlight Cards */}
        <CockpitReveal>
          <section className="hud-glass flex h-full flex-col rounded-2xl p-5 sm:p-6">
            <div className="mb-4 flex items-center justify-between border-b border-white/[0.08] pb-3.5">
              <div className="flex items-center gap-2">
                <Trophy className="h-4 w-4 text-[#e10600]" />
                <h2
                  className="text-lg font-bold uppercase tracking-wider text-white"
                  style={{ fontFamily: "var(--font-display), sans-serif" }}
                >
                  Championship Driver Spotlight
                </h2>
              </div>
              <Link
                href={`/standings?year=${year}`}
                className="inline-flex items-center gap-1 whitespace-nowrap font-mono text-xs font-semibold text-[#ff4d45] transition-colors hover:text-white"
              >
                Full Standings <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {standings.drivers.length === 0 ? (
              <div className="flex flex-1 items-center justify-center rounded-xl border border-dashed border-white/10 p-8 text-center text-sm text-zinc-500">
                {standings.note ?? "No championship standings available."}
              </div>
            ) : (
              <div className="space-y-3">
                {standings.drivers.slice(0, 5).map((driver, idx) => {
                  const maxPts = standings.drivers[0]?.points || 1;
                  const pct = Math.max(
                    8,
                    Math.round((driver.points / maxPts) * 100)
                  );
                  return (
                    <HudCard
                      key={driver.driverNumber}
                      delay={idx * 0.04}
                      className="relative overflow-hidden rounded-xl border border-white/[0.08] bg-[#06070c]/90 p-3.5 transition-colors hover:border-white/20"
                    >
                      {/* Team-color ambient corner glow */}
                      <div
                        className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full opacity-20 blur-2xl"
                        style={{ backgroundColor: driver.teamColour }}
                      />
                      <div className="relative flex items-center gap-3.5">
                        <span
                          className={`w-7 font-mono text-xs font-bold tabular-nums ${
                            driver.position === 1 ? "text-[#ff4d45]" : "text-zinc-400"
                          }`}
                        >
                          P{String(driver.position).padStart(2, "0")}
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
                            <span className="truncate text-sm font-bold text-white">
                              {driver.fullName}
                            </span>
                            <span className="font-mono text-sm font-bold text-white tabular-nums">
                              {driver.points}{" "}
                              <span className="text-[10px] font-normal text-zinc-500">
                                PTS
                              </span>
                            </span>
                          </div>
                          <div className="mt-1.5 flex items-center gap-3">
                            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/[0.06]">
                              <div
                                className="h-full rounded-full"
                                style={{
                                  width: `${pct}%`,
                                  backgroundColor: driver.teamColour,
                                  boxShadow: `0 0 10px ${driver.teamColour}`,
                                }}
                              />
                            </div>
                            <span className="shrink-0 font-mono text-[11px] text-zinc-400">
                              {driver.teamName}
                            </span>
                          </div>
                        </div>
                      </div>
                    </HudCard>
                  );
                })}
              </div>
            )}
          </section>
        </CockpitReveal>

        {/* Speed Comparison Preview */}
        {telemetryPreview ? (
          <SpeedComparisonChart drivers={telemetryPreview.drivers} compact />
        ) : (
          <section className="hud-glass flex items-center justify-center rounded-2xl p-8 text-sm text-zinc-500">
            Select a completed race session in Telemetry to view speed comparisons.
          </section>
        )}
      </div>

      {/* Recent & Upcoming Calendar Highlights */}
      <CockpitReveal>
        <section className="hud-glass overflow-hidden rounded-2xl">
          <div className="flex items-center justify-between border-b border-white/[0.08] px-5 py-4 sm:px-6">
            <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-[#e10600]" />
              <h2
                className="text-lg font-bold uppercase tracking-wider text-white"
                style={{ fontFamily: "var(--font-display), sans-serif" }}
              >
                {year} Grand Prix Highlights
              </h2>
            </div>
            <Link
              href={`/schedule?year=${year}`}
              className="inline-flex items-center gap-1 whitespace-nowrap font-mono text-xs font-semibold text-[#ff4d45] transition-colors hover:text-white"
            >
              All {totalRounds} Rounds <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="grid gap-px bg-white/[0.06] sm:grid-cols-2 lg:grid-cols-4">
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
                  className="group bg-[#07090e]/92 p-5 transition-colors hover:bg-white/[0.04]"
                >
                  <div className="flex items-center justify-between font-mono text-[11px] text-zinc-400">
                    <span>{meeting.country_code}</span>
                    <span>
                      {formatDateRange(meeting.date_start, meeting.date_end)}
                    </span>
                  </div>
                  <div className="mt-2 truncate text-sm font-bold text-white transition-colors group-hover:text-[#ff4d45]">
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
      </CockpitReveal>
    </div>
  );
}
