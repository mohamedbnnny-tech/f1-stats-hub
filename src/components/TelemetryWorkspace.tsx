"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import {
  Activity,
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
 * race control messages, top speed comparisons, lap time evolution, sector
 * classification, and high-frequency car telemetry traces.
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
  const activeMeetingKey = bundle.session?.meeting_key ?? meetings[0]?.meeting_key ?? 0;

  const availableMeetings = useMemo(
    () =>
      meetings.filter(
        (m) =>
          !m.is_cancelled &&
          m.sessions.some((s) => !s.is_cancelled && new Date(s.date_start).getTime() <= serverNowMs)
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
      {/* Session Control Bar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-[#242936] bg-[#101217]/95 p-4 shadow-lg lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="flex flex-col gap-1">
            <label
              htmlFor="meeting-select"
              className="font-mono text-[10px] uppercase tracking-wider text-zinc-400"
            >
              Grand Prix / Event
            </label>
            <select
              id="meeting-select"
              value={activeMeetingKey}
              onChange={(e) => handleMeetingChange(Number(e.target.value))}
              className="rounded-xl border border-[#242936] bg-[#090b0f] px-3 py-2 text-sm font-semibold text-white focus:border-[#e10600] focus:outline-none"
            >
              {availableMeetings.map((m) => (
                <option key={m.meeting_key} value={m.meeting_key}>
                  {m.meeting_name} ({m.circuit_short_name})
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-1">
            <label
              htmlFor="session-select"
              className="font-mono text-[10px] uppercase tracking-wider text-zinc-400"
            >
              Session
            </label>
            <select
              id="session-select"
              value={activeSessionKey}
              onChange={(e) => void loadSession(Number(e.target.value))}
              className="rounded-xl border border-[#242936] bg-[#090b0f] px-3 py-2 text-sm font-semibold text-white focus:border-[#e10600] focus:outline-none"
            >
              {availableSessions.map((s) => (
                <option key={s.session_key} value={s.session_key}>
                  {s.session_name} ({formatSessionTime(s.date_start)})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {bundle.weather && (
            <div className="flex flex-wrap items-center gap-3 rounded-xl border border-[#242936] bg-[#090b0f] px-3.5 py-2 font-mono text-xs text-zinc-300">
              <span className="inline-flex items-center gap-1" title="Track temperature">
                <Thermometer className="h-3.5 w-3.5 text-[#e10600]" />
                TRK {bundle.weather.track_temperature.toFixed(1)}°C
              </span>
              <span className="inline-flex items-center gap-1" title="Air temperature">
                <Sun className="h-3.5 w-3.5 text-amber-400" />
                AIR {bundle.weather.air_temperature.toFixed(1)}°C
              </span>
              <span className="inline-flex items-center gap-1" title="Humidity">
                <Droplets className="h-3.5 w-3.5 text-sky-400" />
                {Math.round(bundle.weather.humidity)}%
              </span>
              <span className="inline-flex items-center gap-1" title="Wind speed">
                <Wind className="h-3.5 w-3.5 text-zinc-400" />
                {bundle.weather.wind_speed.toFixed(1)} m/s
              </span>
              {bundle.weather.rainfall > 0 && (
                <span className="inline-flex items-center gap-1 font-bold text-sky-400">
                  <CloudRain className="h-3.5 w-3.5" />
                  WET
                </span>
              )}
            </div>
          )}

          <button
            type="button"
            disabled={loading || !activeSessionKey}
            onClick={() => activeSessionKey && void loadSession(activeSessionKey)}
            className="inline-flex items-center gap-2 rounded-xl border border-[#e10600]/50 bg-[#e10600]/15 px-3.5 py-2 font-mono text-xs font-semibold text-white transition hover:bg-[#e10600] disabled:opacity-50"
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

      {/* Session Benchmark KPI Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        <div className="rounded-xl border border-purple-500/30 bg-[#101217]/95 px-4 py-3">
          <div className="font-mono text-[10px] uppercase tracking-wider text-purple-300">
            Session Fastest Lap
          </div>
          <div className="mt-1 font-mono text-lg font-bold text-white tabular-nums">
            {formatLapTime(bundle.overallBestLap)}
          </div>
        </div>
        <div className="rounded-xl border border-[#242936] bg-[#101217]/95 px-4 py-3">
          <div className="font-mono text-[10px] uppercase tracking-wider text-zinc-400">
            Purple Sector 1
          </div>
          <div className="mt-1 font-mono text-lg font-bold text-purple-300 tabular-nums">
            {formatSectorTime(bundle.overallBestS1)}
          </div>
        </div>
        <div className="rounded-xl border border-[#242936] bg-[#101217]/95 px-4 py-3">
          <div className="font-mono text-[10px] uppercase tracking-wider text-zinc-400">
            Purple Sector 2
          </div>
          <div className="mt-1 font-mono text-lg font-bold text-purple-300 tabular-nums">
            {formatSectorTime(bundle.overallBestS2)}
          </div>
        </div>
        <div className="rounded-xl border border-[#242936] bg-[#101217]/95 px-4 py-3">
          <div className="font-mono text-[10px] uppercase tracking-wider text-zinc-400">
            Purple Sector 3
          </div>
          <div className="mt-1 font-mono text-lg font-bold text-purple-300 tabular-nums">
            {formatSectorTime(bundle.overallBestS3)}
          </div>
        </div>
        <div className="col-span-2 rounded-xl border border-[#e10600]/30 bg-[#101217]/95 px-4 py-3 sm:col-span-1">
          <div className="font-mono text-[10px] uppercase tracking-wider text-[#ff5c55]">
            Peak Speed Trap
          </div>
          <div className="mt-1 font-mono text-lg font-bold text-white tabular-nums">
            {bundle.topSpeedRecord
              ? `${bundle.topSpeedRecord.speed} km/h (${bundle.topSpeedRecord.acronym})`
              : "—"}
          </div>
        </div>
      </div>

      {/* Race Control Ticker */}
      {bundle.raceControl.length > 0 && (
        <div className="rounded-2xl border border-[#242936] bg-[#0b0d12] px-4 py-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2.5 text-xs">
              <span className="inline-flex shrink-0 items-center gap-1 rounded bg-[#e10600]/20 px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-[#ff544d]">
                <Flag className="h-3 w-3" />
                Race Control
              </span>
              <span className="truncate font-mono text-zinc-200">
                {bundle.raceControl[0].message}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setShowRaceControl((prev) => !prev)}
              className="shrink-0 font-mono text-[11px] font-semibold text-zinc-400 hover:text-white"
            >
              {showRaceControl
                ? "Hide Log"
                : `Log (${bundle.raceControl.length})`}
            </button>
          </div>

          {showRaceControl && (
            <div className="mt-3 max-h-48 space-y-1.5 overflow-y-auto border-t border-[#1e2330] pt-2.5 font-mono text-[11px]">
              {bundle.raceControl.map((rc, i) => (
                <div key={i} className="flex gap-3 text-zinc-400">
                  <span className="shrink-0 text-zinc-500">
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

      {/* Interactive Circuit Corner & Braking Map (/v1/location + /v1/car_data) */}
      {activeSessionKey > 0 && bundle.drivers.length > 0 && (
        <CircuitCornerMap
          sessionKey={activeSessionKey}
          drivers={bundle.drivers}
          circuitName={bundle.session?.circuit_short_name}
        />
      )}

      {/* High-Frequency Car Telemetry Trace (/v1/car_data) */}
      {activeSessionKey > 0 && bundle.drivers.length > 0 && (
        <CarTelemetryTrace sessionKey={activeSessionKey} drivers={bundle.drivers} />
      )}

      {/* Full Driver Timing & Sector Classification Table */}
      <section className="overflow-hidden rounded-2xl border border-[#242936] bg-[#101217]/95 shadow-xl">
        <div className="flex items-center justify-between border-b border-[#242936] px-5 py-4">
          <div className="flex items-center gap-2">
            <Timer className="h-4 w-4 text-[#e10600]" />
            <h2 className="text-base font-bold uppercase tracking-wider text-white">
              Fastest Lap & Sector Classification
            </h2>
          </div>
          <div className="hidden items-center gap-3 font-mono text-[10px] uppercase sm:flex">
            <span className="text-purple-300">■ Overall Best</span>
            <span className="text-emerald-400">■ Personal Best</span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[#242936] bg-[#0b0d12] font-mono text-[10px] uppercase tracking-wider text-zinc-400">
                <th className="px-4 py-3">Pos</th>
                <th className="px-4 py-3">Driver</th>
                <th className="px-3 py-3">Best Lap</th>
                <th className="px-3 py-3">Gap</th>
                <th className="px-3 py-3">S1</th>
                <th className="px-3 py-3">S2</th>
                <th className="px-3 py-3">S3</th>
                <th className="px-3 py-3 text-right">Top Speed</th>
                <th className="px-3 py-3">Tyres</th>
                <th className="px-4 py-3 text-right">Laps</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1a1e29] font-mono tabular-nums">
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
                  <tr key={d.driverNumber} className="transition hover:bg-[#151923]">
                    <td className="px-4 py-2.5 font-bold text-zinc-300">
                      {idx + 1}
                    </td>
                    <td className="px-4 py-2.5 font-sans">
                      <div className="flex items-center gap-2.5">
                        <DriverAvatar
                          src={d.headshotUrl}
                          acronym={d.acronym}
                          fullName={d.fullName}
                          teamColour={d.teamColour}
                          size="sm"
                        />
                        <div>
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono font-bold text-white">
                              {d.acronym}
                            </span>
                            <span className="text-[11px] text-zinc-500">
                              #{d.driverNumber}
                            </span>
                          </div>
                          <div className="text-[11px] text-zinc-400">
                            {d.teamName}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td
                      className={`px-3 py-2.5 font-bold ${
                        isOverallLap ? "text-purple-300" : "text-white"
                      }`}
                    >
                      {formatLapTime(d.bestLap)}
                    </td>
                    <td className="px-3 py-2.5 text-zinc-400">
                      {formatDelta(gap)}
                    </td>
                    <td
                      className={`px-3 py-2.5 ${
                        isS1Purple ? "font-bold text-purple-300" : "text-emerald-400/90"
                      }`}
                    >
                      {formatSectorTime(d.bestS1)}
                    </td>
                    <td
                      className={`px-3 py-2.5 ${
                        isS2Purple ? "font-bold text-purple-300" : "text-emerald-400/90"
                      }`}
                    >
                      {formatSectorTime(d.bestS2)}
                    </td>
                    <td
                      className={`px-3 py-2.5 ${
                        isS3Purple ? "font-bold text-purple-300" : "text-emerald-400/90"
                      }`}
                    >
                      {formatSectorTime(d.bestS3)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-semibold text-white">
                      {d.peakSpeedTrap ? `${d.peakSpeedTrap} km/h` : "—"}
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="flex flex-wrap gap-1">
                        {d.compounds.length > 0 ? (
                          d.compounds.map((comp) => {
                            const style = getCompoundStyle(comp);
                            return (
                              <span
                                key={comp}
                                className={`rounded border px-1.5 py-0.5 text-[10px] font-bold ${style.bgClass} ${style.textClass} ${style.borderClass}`}
                              >
                                {style.short}
                              </span>
                            );
                          })
                        ) : (
                          <span className="text-zinc-600">—</span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-2.5 text-right text-zinc-300">
                      {d.totalLaps}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <div className="flex items-center justify-end gap-2 font-mono text-[11px] text-zinc-500">
        <Activity className="h-3.5 w-3.5 text-[#e10600]" />
        <span>
          Session Key #{activeSessionKey} · Synced{" "}
          {new Date(bundle.fetchedAt).toUTCString()}
        </span>
      </div>
    </div>
  );
}
