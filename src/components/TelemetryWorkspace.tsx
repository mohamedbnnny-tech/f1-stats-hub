"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  CloudRain,
  Droplets,
  Flag,
  Loader2,
  RefreshCw,
  Sun,
  Thermometer,
  Timer,
  Wind,
} from "lucide-react";
import { CarTelemetryTrace } from "@/components/CarTelemetryTrace";
import { CircuitCornerMap } from "@/components/CircuitCornerMap";
import { DriverAvatar } from "@/components/DriverAvatar";
import { DriverTelemetryRadar } from "@/components/DriverTelemetryRadar";
import { LapTimeChart } from "@/components/LapTimeChart";
import { SpeedComparisonChart } from "@/components/SpeedComparisonChart";
import {
  formatDelta,
  formatLapTime,
  formatSectorTime,
  formatSessionTime,
  getCompoundStyle,
} from "@/lib/formatters";
import {
  OpenF1Meeting,
  OpenF1Session,
  SessionTelemetryBundle,
} from "@/types/openf1";

interface TelemetryWorkspaceProps {
  year: number;
  meetings: (OpenF1Meeting & { sessions: OpenF1Session[] })[];
  initialBundle: SessionTelemetryBundle;
  serverNowMs: number;
}

/**
 * Interactive Telemetry Command Center combining session selection, weather,
 * race control messages, speed trap comparisons, lap pace evolution, circuit
 * sector/DRS/braking map, head-to-head radar, car telemetry traces, and timing HUD.
 */
export function TelemetryWorkspace({
  year,
  meetings,
  initialBundle,
  serverNowMs,
}: TelemetryWorkspaceProps) {
  const router = useRouter();
  const [bundle, setBundle] = useState<SessionTelemetryBundle>(initialBundle);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showRaceControl, setShowRaceControl] = useState(false);

  const activeSessionKey = bundle.session?.session_key ?? 0;
  const activeMeetingKey =
    bundle.session?.meeting_key ?? meetings[0]?.meeting_key ?? 0;

  const availableMeetings = useMemo(
    () =>
      meetings.filter(
        (m) =>
          !m.is_cancelled &&
          m.sessions.some(
            (s) => !s.is_cancelled && new Date(s.date_start).getTime() <= serverNowMs
          )
      ),
    [meetings, serverNowMs]
  );

  const currentMeeting =
    availableMeetings.find((m) => m.meeting_key === activeMeetingKey) ??
    availableMeetings[availableMeetings.length - 1];

  const availableSessions = useMemo(() => {
    if (!currentMeeting) return [];
    return currentMeeting.sessions.filter(
      (s) => !s.is_cancelled && new Date(s.date_start).getTime() <= serverNowMs
    );
  }, [currentMeeting, serverNowMs]);

  const loadSession = async (sessionKey: number) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/f1/telemetry?sessionKey=${sessionKey}`);
      if (!res.ok) {
        throw new Error("Failed to load telemetry from OpenF1.");
      }
      const nextBundle = (await res.json()) as SessionTelemetryBundle;
      setBundle(nextBundle);
      router.replace(`/telemetry?year=${year}&session=${sessionKey}`, {
        scroll: false,
      });
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : "Failed to fetch session telemetry."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleMeetingChange = (newMeetingKey: number) => {
    const meeting = availableMeetings.find((m) => m.meeting_key === newMeetingKey);
    if (!meeting) return;
    const started = meeting.sessions.filter(
      (s) => !s.is_cancelled && new Date(s.date_start).getTime() <= serverNowMs
    );
    const preferred =
      started.find((s) => s.session_name === "Race") ??
      started[started.length - 1];
    if (preferred) {
      void loadSession(preferred.session_key);
    }
  };

  return (
    <div className="space-y-6">
      {/* Frosted HUD Session Control Bar */}
      <div className="hud-glass flex flex-col gap-4 rounded-2xl p-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="meeting-select"
              className="font-mono text-[11px] font-medium text-zinc-400"
            >
              Grand Prix / Event
            </label>
            <select
              id="meeting-select"
              value={activeMeetingKey}
              onChange={(e) => handleMeetingChange(Number(e.target.value))}
              className="min-h-[40px] rounded-xl border border-white/10 bg-[#07090e] px-3 py-2 text-sm font-semibold text-white focus:border-[#e10600] focus:outline-none"
            >
              {availableMeetings.map((m) => (
                <option key={m.meeting_key} value={m.meeting_key}>
                  {m.meeting_name} ({m.circuit_short_name})
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="session-select"
              className="font-mono text-[11px] font-medium text-zinc-400"
            >
              Session
            </label>
            <select
              id="session-select"
              value={activeSessionKey}
              onChange={(e) => void loadSession(Number(e.target.value))}
              className="min-h-[40px] rounded-xl border border-white/10 bg-[#07090e] px-3 py-2 text-sm font-semibold text-white focus:border-[#e10600] focus:outline-none"
            >
              {availableSessions.map((s) => (
                <option key={s.session_key} value={s.session_key}>
                  {s.session_name} ({formatSessionTime(s.date_start)})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 lg:justify-end">
          {bundle.weather && (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-xs text-zinc-300 tabular-nums">
              <span className="inline-flex items-center gap-1" title="Track temperature">
                <Thermometer className="h-3.5 w-3.5 text-[#e10600]" />
                TRK {bundle.weather.track_temperature.toFixed(1)}°C
              </span>
              <span className="text-zinc-600" aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1" title="Air temperature">
                <Sun className="h-3.5 w-3.5 text-amber-400" />
                AIR {bundle.weather.air_temperature.toFixed(1)}°C
              </span>
              <span className="text-zinc-600" aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1" title="Humidity">
                <Droplets className="h-3.5 w-3.5 text-sky-400" />
                {Math.round(bundle.weather.humidity)}%
              </span>
              <span className="text-zinc-600" aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1" title="Wind speed">
                <Wind className="h-3.5 w-3.5 text-zinc-400" />
                {bundle.weather.wind_speed.toFixed(1)} m/s
              </span>
              {bundle.weather.rainfall > 0 && (
                <>
                  <span className="text-zinc-600" aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 font-bold text-sky-400">
                    <CloudRain className="h-3.5 w-3.5" />
                    Wet
                  </span>
                </>
              )}
            </div>
          )}

          <button
            type="button"
            disabled={loading || !activeSessionKey}
            onClick={() => activeSessionKey && void loadSession(activeSessionKey)}
            className="inline-flex min-h-[40px] items-center gap-2 whitespace-nowrap shrink-0 rounded-xl border border-[#e10600]/60 bg-[#e10600]/15 px-4 py-2 font-mono text-xs font-semibold text-white transition-colors hover:bg-[#e10600] disabled:opacity-50"
          >
            {loading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5" />
            )}
            Refresh Feed
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-[#e10600]/50 bg-[#e10600]/10 px-4 py-3 text-sm text-red-200">
          {error}
        </div>
      )}

      {/* Unified 5-Column Benchmark Timing Strip */}
      <div className="hud-glass grid grid-cols-2 gap-px overflow-hidden rounded-2xl bg-white/[0.06] sm:grid-cols-5">
        <div className="bg-[#07090e]/90 px-4 py-3.5">
          <div className="font-mono text-[11px] text-purple-300">
            Session Fastest Lap
          </div>
          <div className="mt-1 font-mono text-lg font-bold text-white tabular-nums">
            {formatLapTime(bundle.overallBestLap)}
          </div>
        </div>
        <div className="bg-[#07090e]/90 px-4 py-3.5">
          <div className="font-mono text-[11px] text-zinc-400">
            Best Sector 1
          </div>
          <div className="mt-1 font-mono text-lg font-bold text-purple-300 tabular-nums">
            {formatSectorTime(bundle.overallBestS1)}
          </div>
        </div>
        <div className="bg-[#07090e]/90 px-4 py-3.5">
          <div className="font-mono text-[11px] text-zinc-400">
            Best Sector 2
          </div>
          <div className="mt-1 font-mono text-lg font-bold text-purple-300 tabular-nums">
            {formatSectorTime(bundle.overallBestS2)}
          </div>
        </div>
        <div className="bg-[#07090e]/90 px-4 py-3.5">
          <div className="font-mono text-[11px] text-zinc-400">
            Best Sector 3
          </div>
          <div className="mt-1 font-mono text-lg font-bold text-purple-300 tabular-nums">
            {formatSectorTime(bundle.overallBestS3)}
          </div>
        </div>
        <div className="col-span-2 bg-[#07090e]/90 px-4 py-3.5 sm:col-span-1">
          <div className="font-mono text-[11px] text-[#ff4d45]">
            Peak Speed Trap
          </div>
          <div className="mt-1 font-mono text-lg font-bold text-white tabular-nums">
            {bundle.topSpeedRecord
              ? `${bundle.topSpeedRecord.speed} km/h (${bundle.topSpeedRecord.acronym})`
              : "—"}
          </div>
        </div>
      </div>

      {/* Race Control Feed */}
      {bundle.raceControl.length > 0 && (
        <div className="hud-glass rounded-2xl px-4 py-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2.5 text-xs">
              <span className="inline-flex shrink-0 items-center gap-1.5 font-mono text-[11px] font-semibold text-[#ff4d45]">
                <Flag className="h-3.5 w-3.5" />
                Race Control
              </span>
              <span className="text-zinc-600" aria-hidden="true">·</span>
              <span className="truncate font-mono text-zinc-200">
                {bundle.raceControl[0].message}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setShowRaceControl((prev) => !prev)}
              className="shrink-0 whitespace-nowrap font-mono text-xs font-semibold text-zinc-400 transition-colors hover:text-white"
            >
              {showRaceControl
                ? "Hide Log"
                : `Log (${bundle.raceControl.length})`}
            </button>
          </div>

          {showRaceControl && (
            <div className="mt-3 max-h-48 divide-y divide-white/[0.06] overflow-y-auto border-t border-white/[0.08] pt-2 font-mono text-[11px]">
              {bundle.raceControl.map((rc, i) => (
                <div key={i} className="flex gap-3 py-1.5 text-zinc-400">
                  <span className="w-8 shrink-0 text-zinc-500 tabular-nums">
                    {rc.lap_number ? `L${rc.lap_number}` : "--"}
                  </span>
                  <span className="text-zinc-200">{rc.message}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Charts: Speed Comparison + Lap Time Evolution */}
      <div className="grid gap-6 xl:grid-cols-2">
        <SpeedComparisonChart drivers={bundle.drivers} />
        <LapTimeChart drivers={bundle.drivers} />
      </div>

      {/* Interactive Circuit Sector, DRS & Braking Map */}
      {activeSessionKey > 0 && bundle.drivers.length > 0 && (
        <CircuitCornerMap
          sessionKey={activeSessionKey}
          drivers={bundle.drivers}
          circuitName={bundle.session?.circuit_short_name}
        />
      )}

      {/* Head-to-Head Driver Telemetry Radar */}
      {activeSessionKey > 0 && bundle.drivers.length >= 2 && (
        <DriverTelemetryRadar
          sessionKey={activeSessionKey}
          drivers={bundle.drivers}
        />
      )}

      {/* High-Frequency Car Telemetry Trace */}
      {activeSessionKey > 0 && bundle.drivers.length > 0 && (
        <CarTelemetryTrace sessionKey={activeSessionKey} drivers={bundle.drivers} />
      )}

      {/* Cockpit Classification Spotlight Cards */}
      <motion.section
        initial={{ opacity: 0, y: 18 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.05 }}
        transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
        className="hud-glass overflow-hidden rounded-2xl p-5 sm:p-6"
      >
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-4">
          <div className="flex items-center gap-2">
            <Timer className="h-4 w-4 text-[#e10600]" />
            <h2
              className="text-lg font-bold uppercase tracking-wider text-white"
              style={{ fontFamily: "var(--font-display), sans-serif" }}
            >
              Driver Classification &amp; Sector Telemetry
            </h2>
          </div>
          <div className="flex items-center gap-4 font-mono text-[11px] text-zinc-400">
            <span className="inline-flex items-center gap-1.5 text-purple-300">
              <span className="h-2 w-2 rounded-xs bg-purple-400" />
              Overall Best
            </span>
            <span className="inline-flex items-center gap-1.5 text-emerald-400">
              <span className="h-2 w-2 rounded-xs bg-emerald-400" />
              Personal Best
            </span>
          </div>
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          {bundle.drivers.map((d, idx) => {
            const gap =
              d.bestLap && bundle.overallBestLap
                ? d.bestLap - bundle.overallBestLap
                : null;
            const isOverallLap =
              d.bestLap !== null && d.bestLap === bundle.overallBestLap;
            const isS1Purple =
              d.bestS1 !== null && d.bestS1 === bundle.overallBestS1;
            const isS2Purple =
              d.bestS2 !== null && d.bestS2 === bundle.overallBestS2;
            const isS3Purple =
              d.bestS3 !== null && d.bestS3 === bundle.overallBestS3;

            return (
              <div
                key={d.driverNumber}
                className="group relative overflow-hidden rounded-xl border border-white/[0.07] bg-[#06070b]/90 p-3.5 transition-all hover:-translate-y-0.5 hover:border-white/20"
              >
                {/* Subtle team-color ambient glow */}
                <div
                  className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full opacity-15 blur-2xl transition-opacity group-hover:opacity-30"
                  style={{ backgroundColor: d.teamColour }}
                />

                <div className="relative flex items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className={`w-6 shrink-0 font-mono text-xs font-bold tabular-nums ${
                        idx === 0 ? "text-[#ff4d45]" : "text-zinc-400"
                      }`}
                    >
                      P{String(idx + 1).padStart(2, "0")}
                    </span>
                    <DriverAvatar
                      src={d.headshotUrl}
                      acronym={d.acronym}
                      fullName={d.fullName}
                      teamColour={d.teamColour}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <div className="flex items-baseline gap-1.5">
                        <span className="font-mono text-sm font-bold text-white">
                          {d.acronym}
                        </span>
                        <span className="text-[11px] text-zinc-500">
                          #{d.driverNumber}
                        </span>
                      </div>
                      <div className="truncate text-[11px] text-zinc-400">
                        {d.teamName}
                      </div>
                    </div>
                  </div>

                  <div className="shrink-0 text-right font-mono tabular-nums">
                    <div
                      className={`text-sm font-bold ${
                        isOverallLap ? "text-purple-300" : "text-white"
                      }`}
                    >
                      {formatLapTime(d.bestLap)}
                    </div>
                    <div className="text-[11px] text-zinc-400">
                      {formatDelta(gap)}
                    </div>
                  </div>
                </div>

                {/* Sector & Speed Strip */}
                <div className="relative mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-2.5 font-mono text-[11px] tabular-nums">
                  <div className="flex items-center gap-3">
                    <span
                      className={
                        isS1Purple
                          ? "font-bold text-purple-300"
                          : "text-emerald-400/90"
                      }
                    >
                      S1 {formatSectorTime(d.bestS1)}
                    </span>
                    <span
                      className={
                        isS2Purple
                          ? "font-bold text-purple-300"
                          : "text-emerald-400/90"
                      }
                    >
                      S2 {formatSectorTime(d.bestS2)}
                    </span>
                    <span
                      className={
                        isS3Purple
                          ? "font-bold text-purple-300"
                          : "text-emerald-400/90"
                      }
                    >
                      S3 {formatSectorTime(d.bestS3)}
                    </span>
                  </div>

                  <div className="flex items-center gap-2.5 text-zinc-300">
                    <span>
                      {d.peakSpeedTrap ? `${d.peakSpeedTrap} km/h` : "—"}
                    </span>
                    <span className="text-zinc-500">{d.totalLaps}L</span>
                    {d.compounds.slice(-2).map((comp) => {
                      const style = getCompoundStyle(comp);
                      return (
                        <span
                          key={comp}
                          className={`rounded border px-1.5 py-0.5 text-[10px] font-bold ${style.bgClass} ${style.textClass} ${style.borderClass}`}
                        >
                          {style.short}
                        </span>
                      );
                    })}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </motion.section>
    </div>
  );
}
