"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Cpu, Loader2 } from "lucide-react";
import { formatLapTime } from "@/lib/formatters";
import { CarTelemetryTraceResponse, DriverLapSummary } from "@/types/openf1";

interface CarTelemetryTraceProps {
  sessionKey: number;
  drivers: DriverLapSummary[];
}

const RPM_LED_COUNT = 15;

/**
 * Cockpit HUD Car Telemetry Console rendering 3.7 Hz OpenF1 `/v1/car_data`
 * channels (Speed, Throttle, Brake, Gear, RPM, DRS) with glowing RPM shift-lights,
 * gradient area fills, and synchronized hover scrub readout.
 */
export function CarTelemetryTrace({ sessionKey, drivers }: CarTelemetryTraceProps) {
  const timedDrivers = drivers.filter((d) => d.bestLap !== null);
  const [selectedDriver, setSelectedDriver] = useState<number>(
    timedDrivers[0]?.driverNumber ?? drivers[0]?.driverNumber ?? 1
  );
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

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
        setHoverIdx(null);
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
  const speedHeight = 165;
  const pedalHeight = 110;
  const padL = 44;
  const padR = 16;
  const innerW = width - padL - padR;

  const samples = trace?.samples ?? [];
  const maxSpeed = Math.max(330, ...samples.map((s) => s.speed));
  const peakTraceSpeed = samples.length ? Math.max(...samples.map((s) => s.speed)) : 0;
  const peakRpm = samples.length ? Math.max(...samples.map((s) => s.rpm)) : 0;
  const topGear = samples.length ? Math.max(...samples.map((s) => s.gear)) : 0;

  const activeSample =
    hoverIdx !== null && samples[hoverIdx]
      ? samples[hoverIdx]
      : samples.length > 0
        ? samples[Math.floor(samples.length * 0.5)]
        : null;

  const displayRpm = activeSample?.rpm ?? peakRpm;
  const rpmCeiling = Math.max(12000, peakRpm);
  const rpmRatio = Math.max(0, Math.min(1, displayRpm / rpmCeiling));
  const litLeds = Math.round(rpmRatio * RPM_LED_COUNT);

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

  const buildAreaPath = (
    vals: number[],
    minV: number,
    maxV: number,
    h: number
  ) => {
    if (vals.length === 0) return "";
    const padY = 12;
    const bottomY = h - padY;
    const line = buildPolyline(vals, minV, maxV, h);
    const firstX = padL.toFixed(1);
    const lastX = (padL + innerW).toFixed(1);
    return `${line} L ${lastX} ${bottomY} L ${firstX} ${bottomY} Z`;
  };

  const handlePointerScrub = (e: React.MouseEvent<SVGSVGElement>) => {
    if (samples.length === 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * width;
    const ratio = Math.max(0, Math.min(1, (relX - padL) / innerW));
    setHoverIdx(Math.round(ratio * (samples.length - 1)));
  };

  const hoverX =
    hoverIdx !== null && samples.length > 1
      ? padL + (hoverIdx / (samples.length - 1)) * innerW
      : null;

  return (
    <motion.section
      initial={{ opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.06 }}
      transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
      className="hud-glass rounded-2xl p-5 sm:p-6"
    >
      <div className="mb-4 flex flex-col gap-3 border-b border-white/[0.08] pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <Cpu className="h-4 w-4 text-[#e10600]" />
            <h2
              className="text-lg font-bold uppercase tracking-wider text-white"
              style={{ fontFamily: "var(--font-display), sans-serif" }}
            >
              Cockpit Car Telemetry Trace
            </h2>
          </div>
          <p className="mt-0.5 text-xs text-zinc-400">
            3.7 Hz speed, throttle, braking, RPM shift-lights &amp; gear channels · hover traces to scrub lap
          </p>
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="car-trace-driver" className="font-mono text-xs text-zinc-400">
            Driver:
          </label>
          <select
            id="car-trace-driver"
            value={effectiveDriver}
            onChange={(e) => setSelectedDriver(Number(e.target.value))}
            className="min-h-[38px] rounded-xl border border-white/10 bg-[#07090e] px-3 py-1.5 font-mono text-xs font-semibold text-white focus:border-[#e10600] focus:outline-none"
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
        <div className="flex h-56 items-center justify-center gap-2 rounded-xl border border-white/[0.07] bg-[#06070b]/85 text-sm text-zinc-400">
          <Loader2 className="h-4 w-4 animate-spin text-[#e10600]" />
          <span>Streaming cockpit telemetry channels...</span>
        </div>
      ) : error ? (
        <div className="flex h-44 items-center justify-center rounded-xl border border-dashed border-white/10 bg-[#06070b]/85 px-4 text-center text-sm text-zinc-500">
          {error}
        </div>
      ) : trace && samples.length > 0 ? (
        <div className="space-y-4">
          {/* Cockpit HUD Glowing RPM Shift-Light Array + Live Readout */}
          <div className="flex flex-col gap-3 rounded-xl border border-white/[0.08] bg-[#06070b]/95 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-1.5">
              {Array.from({ length: RPM_LED_COUNT }, (_, idx) => {
                const isLit = idx < litLeds;
                const ledColor =
                  idx < 5 ? "#10b981" : idx < 10 ? "#e10600" : "#38bdf8";
                return (
                  <span
                    key={idx}
                    className="h-2.5 flex-1 rounded-full transition-all duration-100 sm:w-3.5 sm:flex-none"
                    style={{
                      backgroundColor: isLit ? ledColor : "rgba(255,255,255,0.08)",
                      boxShadow: isLit ? `0 0 10px ${ledColor}` : "none",
                    }}
                  />
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-3 font-mono text-xs tabular-nums">
              <span className="text-zinc-400">
                <strong className="text-white">
                  {activeSample?.speed ?? peakTraceSpeed}
                </strong>{" "}
                km/h
              </span>
              <span className="text-zinc-600" aria-hidden="true">·</span>
              <span className="text-zinc-300">
                G<strong className="text-white">{activeSample?.gear ?? topGear}</strong>
              </span>
              <span className="text-zinc-600" aria-hidden="true">·</span>
              <span className="text-zinc-300">
                {displayRpm.toLocaleString()} RPM
              </span>
              {(activeSample?.drs ?? 0) >= 10 && (
                <>
                  <span className="text-zinc-600" aria-hidden="true">·</span>
                  <span className="font-bold text-emerald-400">DRS OPEN</span>
                </>
              )}
            </div>
          </div>

          {/* Unified 4-column telemetry metrics */}
          <div className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-white/[0.08] bg-white/[0.06] sm:grid-cols-4">
            <div className="bg-[#07090e] px-4 py-3">
              <div className="font-mono text-[11px] text-zinc-500">
                Fastest Lap
              </div>
              <div className="mt-1 font-mono text-base font-bold text-white tabular-nums">
                L{trace.lapNumber} · {formatLapTime(trace.lapDuration)}
              </div>
            </div>
            <div className="bg-[#07090e] px-4 py-3">
              <div className="font-mono text-[11px] text-zinc-500">
                Peak Speed
              </div>
              <div className="mt-1 font-mono text-base font-bold text-white tabular-nums">
                {peakTraceSpeed}{" "}
                <span className="text-xs font-normal text-zinc-400">km/h</span>
              </div>
            </div>
            <div className="bg-[#07090e] px-4 py-3">
              <div className="font-mono text-[11px] text-zinc-500">
                Max Engine RPM
              </div>
              <div className="mt-1 font-mono text-base font-bold text-white tabular-nums">
                {peakRpm.toLocaleString()}
              </div>
            </div>
            <div className="bg-[#07090e] px-4 py-3">
              <div className="font-mono text-[11px] text-zinc-500">
                Peak Gear
              </div>
              <div className="mt-1 font-mono text-base font-bold text-white tabular-nums">
                G{topGear}
              </div>
            </div>
          </div>

          {/* Speed Channel with Area Gradient Fill */}
          <div className="rounded-xl border border-white/[0.08] bg-[#06070b]/95 p-3.5">
            <div className="mb-1 flex items-center justify-between text-[11px] font-mono uppercase text-zinc-400">
              <span>Speed Trace (km/h)</span>
              <span style={{ color: teamColour }}>{activeDriverMeta?.acronym}</span>
            </div>
            <svg
              viewBox={`0 0 ${width} ${speedHeight}`}
              className="h-auto w-full cursor-crosshair select-none"
              onMouseMove={handlePointerScrub}
              onMouseLeave={() => setHoverIdx(null)}
            >
              <defs>
                <linearGradient id="speed-area-grad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={teamColour} stopOpacity="0.38" />
                  <stop offset="100%" stopColor={teamColour} stopOpacity="0.02" />
                </linearGradient>
              </defs>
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
                      stroke="rgba(255,255,255,0.07)"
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
                d={buildAreaPath(
                  samples.map((s) => s.speed),
                  0,
                  maxSpeed,
                  speedHeight
                )}
                fill="url(#speed-area-grad)"
              />
              <path
                d={buildPolyline(
                  samples.map((s) => s.speed),
                  0,
                  maxSpeed,
                  speedHeight
                )}
                fill="none"
                stroke={teamColour}
                strokeWidth="2.3"
              />
              {hoverX !== null && (
                <line
                  x1={hoverX}
                  y1={10}
                  x2={hoverX}
                  y2={speedHeight - 10}
                  stroke="#ffffff"
                  strokeOpacity="0.45"
                  strokeDasharray="3 3"
                />
              )}
            </svg>
          </div>

          {/* Throttle & Brake Channels with Area Gradient Fills */}
          <div className="rounded-xl border border-white/[0.08] bg-[#06070b]/95 p-3.5">
            <div className="mb-1 flex items-center justify-between text-[11px] font-mono uppercase">
              <span className="text-zinc-400">Pedal Inputs (0–100%)</span>
              <div className="flex items-center gap-4 tabular-nums">
                <span className="text-emerald-400">
                  ● Throttle {activeSample ? `${activeSample.throttle}%` : ""}
                </span>
                <span className="text-[#ff4d45]">
                  ● Brake {activeSample ? `${activeSample.brake}%` : ""}
                </span>
              </div>
            </div>
            <svg
              viewBox={`0 0 ${width} ${pedalHeight}`}
              className="h-auto w-full cursor-crosshair select-none"
              onMouseMove={handlePointerScrub}
              onMouseLeave={() => setHoverIdx(null)}
            >
              <defs>
                <linearGradient id="throttle-area-grad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#22c55e" stopOpacity="0.28" />
                  <stop offset="100%" stopColor="#22c55e" stopOpacity="0" />
                </linearGradient>
                <linearGradient id="brake-area-grad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#e10600" stopOpacity="0.34" />
                  <stop offset="100%" stopColor="#e10600" stopOpacity="0" />
                </linearGradient>
              </defs>
              {[0, 50, 100].map((pct) => {
                const y = 12 + (pedalHeight - 24) - (pct / 100) * (pedalHeight - 24);
                return (
                  <g key={pct}>
                    <line
                      x1={padL}
                      y1={y}
                      x2={width - padR}
                      y2={y}
                      stroke="rgba(255,255,255,0.07)"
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
                d={buildAreaPath(
                  samples.map((s) => s.throttle),
                  0,
                  100,
                  pedalHeight
                )}
                fill="url(#throttle-area-grad)"
              />
              <path
                d={buildPolyline(
                  samples.map((s) => s.throttle),
                  0,
                  100,
                  pedalHeight
                )}
                fill="none"
                stroke="#22c55e"
                strokeWidth="1.9"
              />
              <path
                d={buildAreaPath(
                  samples.map((s) => s.brake),
                  0,
                  100,
                  pedalHeight
                )}
                fill="url(#brake-area-grad)"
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
                strokeWidth="1.9"
              />
              {hoverX !== null && (
                <line
                  x1={hoverX}
                  y1={10}
                  x2={hoverX}
                  y2={pedalHeight - 10}
                  stroke="#ffffff"
                  strokeOpacity="0.45"
                  strokeDasharray="3 3"
                />
              )}
            </svg>
          </div>
        </div>
      ) : null}
    </motion.section>
  );
}
