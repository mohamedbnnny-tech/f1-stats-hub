"use client";

import { useEffect, useState } from "react";
import { Cpu, Loader2 } from "lucide-react";
import { formatLapTime } from "@/lib/formatters";
import { CarTelemetryTraceResponse, DriverLapSummary } from "@/types/openf1";

interface CarTelemetryTraceProps {
  sessionKey: number;
  drivers: DriverLapSummary[];
}

/**
 * Renders high-frequency (~3.7 Hz) OpenF1 `/v1/car_data` telemetry traces
 * (Speed, Throttle, Brake, Gear, RPM) for any selected driver's fastest lap.
 */
export function CarTelemetryTrace({ sessionKey, drivers }: CarTelemetryTraceProps) {
  const timedDrivers = drivers.filter((d) => d.bestLap !== null);
  const [selectedDriver, setSelectedDriver] = useState<number>(
    timedDrivers[0]?.driverNumber ?? drivers[0]?.driverNumber ?? 1
  );

  // Derive valid driver synchronously so switching sessions never triggers cascading effects
  const effectiveDriver = timedDrivers.some(
    (d) => d.driverNumber === selectedDriver
  )
    ? selectedDriver
    : timedDrivers[0]?.driverNumber ?? drivers[0]?.driverNumber ?? 1;

  const requestKey = `${sessionKey}:${effectiveDriver}`;
  const [traceState, setTraceState] = useState<{
    key: string;
    trace: CarTelemetryTraceResponse | null;
    error: string | null;
  }>({ key: "", trace: null, error: null });

  const loading = Boolean(sessionKey && effectiveDriver && traceState.key !== requestKey);
  const trace = traceState.key === requestKey ? traceState.trace : null;
  const error = traceState.key === requestKey ? traceState.error : null;

  useEffect(() => {
    if (!sessionKey || !effectiveDriver) return;
    const controller = new AbortController();
    const currentKey = `${sessionKey}:${effectiveDriver}`;

    fetch(
      `/api/f1/car-data?sessionKey=${sessionKey}&driverNumber=${effectiveDriver}`,
      { signal: controller.signal }
    )
      .then(async (res) => {
        if (!res.ok) {
          const body = (await res.json().catch(() => ({}))) as { error?: string };
          throw new Error(body.error ?? "Car telemetry unavailable for this lap.");
        }
        return (await res.json()) as CarTelemetryTraceResponse;
      })
      .then((data) => {
        setTraceState({ key: currentKey, trace: data, error: null });
      })
      .catch((err: unknown) => {
        if ((err as { name?: string }).name === "AbortError") return;
        setTraceState({
          key: currentKey,
          trace: null,
          error:
            err instanceof Error
              ? err.message
              : "Car telemetry unavailable for this driver.",
        });
      });

    return () => controller.abort();
  }, [sessionKey, effectiveDriver]);

  const activeDriverMeta = drivers.find((d) => d.driverNumber === effectiveDriver);
  const teamColour = activeDriverMeta?.teamColour ?? "#e10600";

  const width = 820;
  const speedHeight = 160;
  const pedalHeight = 105;
  const padL = 44;
  const padR = 16;
  const innerW = width - padL - padR;

  const samples = trace?.samples ?? [];
  const maxSpeed = Math.max(330, ...samples.map((s) => s.speed));
  const peakTraceSpeed = samples.length ? Math.max(...samples.map((s) => s.speed)) : 0;
  const peakRpm = samples.length ? Math.max(...samples.map((s) => s.rpm)) : 0;
  const topGear = samples.length ? Math.max(...samples.map((s) => s.gear)) : 0;

  const buildPolyline = (
    vals: number[],
    minV: number,
    maxV: number,
    h: number
  ) => {
    const padY = 12;
    const usableH = h - padY * 2;
    return vals
      .map((val, idx) => {
        const x = padL + (idx / Math.max(1, vals.length - 1)) * innerW;
        const norm = (val - minV) / Math.max(1, maxV - minV);
        const y = padY + usableH - norm * usableH;
        return `${idx === 0 ? "M" : "L"} ${x.toFixed(1)} ${y.toFixed(1)}`;
      })
      .join(" ");
  };

  return (
    <section className="rounded-2xl border border-[#242936] bg-[#101217]/95 p-5 shadow-xl">
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <Cpu className="h-4 w-4 text-[#e10600]" />
            <h2 className="text-base font-bold uppercase tracking-wider text-white">
              Car Telemetry Trace (Fastest Lap)
            </h2>
          </div>
          <p className="mt-0.5 text-xs text-zinc-400">
            3.7 Hz speed, throttle, braking, RPM & gear channels from OpenF1{" "}
            <code className="font-mono text-zinc-300">/v1/car_data</code>
          </p>
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="car-trace-driver" className="text-xs text-zinc-400">
            Driver:
          </label>
          <select
            id="car-trace-driver"
            value={effectiveDriver}
            onChange={(e) => setSelectedDriver(Number(e.target.value))}
            className="rounded-xl border border-[#242936] bg-[#0a0c10] px-3 py-1.5 font-mono text-xs font-semibold text-white focus:border-[#e10600] focus:outline-none"
          >
            {timedDrivers.map((d) => (
              <option key={d.driverNumber} value={d.driverNumber}>
                #{d.driverNumber} {d.acronym} — {d.teamName} (
                {formatLapTime(d.bestLap)})
              </option>
            ))}
          </select>
        </div>
      </div>

      {loading ? (
        <div className="flex h-56 items-center justify-center gap-2 rounded-xl border border-[#242936] bg-[#090b0f] text-sm text-zinc-400">
          <Loader2 className="h-4 w-4 animate-spin text-[#e10600]" />
          <span>Streaming telemetry channels...</span>
        </div>
      ) : error ? (
        <div className="flex h-44 items-center justify-center rounded-xl border border-dashed border-[#242936] bg-[#090b0f] px-4 text-center text-sm text-zinc-500">
          {error}
        </div>
      ) : trace && samples.length > 0 ? (
        <div className="space-y-4">
          {/* Quick telemetry metrics */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-[#242936] bg-[#0a0c10] px-3 py-2.5">
              <div className="text-[11px] uppercase tracking-wider text-zinc-500">
                Fastest Lap
              </div>
              <div className="mt-0.5 font-mono text-base font-bold text-white tabular-nums">
                L{trace.lapNumber} · {formatLapTime(trace.lapDuration)}
              </div>
            </div>
            <div className="rounded-xl border border-[#242936] bg-[#0a0c10] px-3 py-2.5">
              <div className="text-[11px] uppercase tracking-wider text-zinc-500">
                Peak Speed
              </div>
              <div className="mt-0.5 font-mono text-base font-bold text-white tabular-nums">
                {peakTraceSpeed} <span className="text-xs text-zinc-400">km/h</span>
              </div>
            </div>
            <div className="rounded-xl border border-[#242936] bg-[#0a0c10] px-3 py-2.5">
              <div className="text-[11px] uppercase tracking-wider text-zinc-500">
                Max Engine RPM
              </div>
              <div className="mt-0.5 font-mono text-base font-bold text-white tabular-nums">
                {peakRpm.toLocaleString()}
              </div>
            </div>
            <div className="rounded-xl border border-[#242936] bg-[#0a0c10] px-3 py-2.5">
              <div className="text-[11px] uppercase tracking-wider text-zinc-500">
                Peak Gear
              </div>
              <div className="mt-0.5 font-mono text-base font-bold text-white tabular-nums">
                G{topGear}
              </div>
            </div>
          </div>

          {/* Speed Channel */}
          <div className="rounded-xl border border-[#242936] bg-[#090b0f] p-3">
            <div className="mb-1 flex items-center justify-between text-[11px] font-mono uppercase text-zinc-400">
              <span>Speed Trace (km/h)</span>
              <span style={{ color: teamColour }}>{activeDriverMeta?.acronym}</span>
            </div>
            <svg viewBox={`0 0 ${width} ${speedHeight}`} className="h-auto w-full">
              {[0, 100, 200, 300].map((spd) => {
                const y =
                  12 + (speedHeight - 24) - (spd / maxSpeed) * (speedHeight - 24);
                return (
                  <g key={spd}>
                    <line
                      x1={padL}
                      y1={y}
                      x2={width - padR}
                      y2={y}
                      stroke="#1d222e"
                      strokeDasharray="3 4"
                    />
                    <text
                      x={padL - 6}
                      y={y + 3}
                      textAnchor="end"
                      className="fill-zinc-500 font-mono text-[10px]"
                    >
                      {spd}
                    </text>
                  </g>
                );
              })}
              <path
                d={buildPolyline(
                  samples.map((s) => s.speed),
                  0,
                  maxSpeed,
                  speedHeight
                )}
                fill="none"
                stroke={teamColour}
                strokeWidth="2.2"
              />
            </svg>
          </div>

          {/* Throttle & Brake Channels */}
          <div className="rounded-xl border border-[#242936] bg-[#090b0f] p-3">
            <div className="mb-1 flex items-center justify-between text-[11px] font-mono uppercase">
              <span className="text-zinc-400">Pedal Inputs (0–100%)</span>
              <div className="flex items-center gap-4">
                <span className="text-emerald-400">● Throttle</span>
                <span className="text-[#e10600]">● Brake</span>
              </div>
            </div>
            <svg viewBox={`0 0 ${width} ${pedalHeight}`} className="h-auto w-full">
              {[0, 50, 100].map((pct) => {
                const y = 12 + (pedalHeight - 24) - (pct / 100) * (pedalHeight - 24);
                return (
                  <g key={pct}>
                    <line
                      x1={padL}
                      y1={y}
                      x2={width - padR}
                      y2={y}
                      stroke="#1d222e"
                      strokeDasharray="3 4"
                    />
                    <text
                      x={padL - 6}
                      y={y + 3}
                      textAnchor="end"
                      className="fill-zinc-500 font-mono text-[10px]"
                    >
                      {pct}%
                    </text>
                  </g>
                );
              })}
              <path
                d={buildPolyline(
                  samples.map((s) => s.throttle),
                  0,
                  100,
                  pedalHeight
                )}
                fill="none"
                stroke="#22c55e"
                strokeWidth="1.8"
              />
              <path
                d={buildPolyline(
                  samples.map((s) => s.brake),
                  0,
                  100,
                  pedalHeight
                )}
                fill="none"
                stroke="#e10600"
                strokeWidth="1.8"
              />
            </svg>
          </div>
        </div>
      ) : null}
    </section>
  );
}
