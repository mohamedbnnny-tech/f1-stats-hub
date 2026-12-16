"use client";

import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { ArrowLeftRight, Loader2, Radar } from "lucide-react";
import { DriverAvatar } from "@/components/DriverAvatar";
import { formatLapTime } from "@/lib/formatters";
import {
  DriverLapSummary,
  DriverRadarAxis,
  DriverTelemetryRadarResponse,
} from "@/types/openf1";

interface DriverTelemetryRadarProps {
  sessionKey: number;
  drivers: DriverLapSummary[];
}

const CX = 210;
const CY = 190;
const RADIUS = 128;
const RINGS = [20, 40, 60, 80, 100];

function polarToCartesian(angleRad: number, normPct: number) {
  const r = (normPct / 100) * RADIUS;
  return {
    x: CX + r * Math.cos(angleRad),
    y: CY + r * Math.sin(angleRad),
  };
}

/**
 * Head-to-Head 6-axis Spider/Radar chart comparing throttle application,
 * braking deceleration, corner apex speeds (Slow / Med / Fast), and peak speed
 * between two selected drivers using real OpenF1 telemetry.
 */
export function DriverTelemetryRadar({
  sessionKey,
  drivers,
}: DriverTelemetryRadarProps) {
  const timedDrivers = useMemo(
    () => drivers.filter((d) => d.bestLap !== null),
    [drivers]
  );

  const [driverANum, setDriverANum] = useState<number>(
    timedDrivers[0]?.driverNumber ?? drivers[0]?.driverNumber ?? 1
  );
  const [driverBNum, setDriverBNum] = useState<number>(
    timedDrivers[1]?.driverNumber ??
      timedDrivers[0]?.driverNumber ??
      drivers[1]?.driverNumber ??
      4
  );
  const [hoveredAxisKey, setHoveredAxisKey] = useState<
    DriverRadarAxis["key"] | null
  >(null);

  const effectiveDriverA = timedDrivers.some(
    (d) => d.driverNumber === driverANum
  )
    ? driverANum
    : timedDrivers[0]?.driverNumber ?? drivers[0]?.driverNumber ?? 1;

  const fallbackB =
    timedDrivers.find((d) => d.driverNumber !== effectiveDriverA)
      ?.driverNumber ?? effectiveDriverA;

  const effectiveDriverB =
    driverBNum !== effectiveDriverA &&
    timedDrivers.some((d) => d.driverNumber === driverBNum)
      ? driverBNum
      : fallbackB;

  const driverAMeta = drivers.find((d) => d.driverNumber === effectiveDriverA);
  const driverBMeta = drivers.find((d) => d.driverNumber === effectiveDriverB);

  const requestKey = `${sessionKey}:${effectiveDriverA}:${effectiveDriverB}`;
  const [radarState, setRadarState] = useState<{
    key: string;
    data: DriverTelemetryRadarResponse | null;
    error: string | null;
  }>({ key: "", data: null, error: null });

  const canQuery =
    Boolean(sessionKey) &&
    effectiveDriverA > 0 &&
    effectiveDriverB > 0 &&
    effectiveDriverA !== effectiveDriverB;

  const loading = canQuery && radarState.key !== requestKey;
  const data = radarState.key === requestKey ? radarState.data : null;
  const error = radarState.key === requestKey ? radarState.error : null;

  useEffect(() => {
    if (!canQuery) return;
    const controller = new AbortController();
    const currentKey = `${sessionKey}:${effectiveDriverA}:${effectiveDriverB}`;

    fetch(
      `/api/f1/driver-radar?sessionKey=${sessionKey}&driverA=${effectiveDriverA}&driverB=${effectiveDriverB}`,
      { signal: controller.signal }
    )
      .then(async (res) => {
        if (!res.ok) {
          const body = (await res.json().catch(() => ({}))) as {
            error?: string;
          };
          throw new Error(
            body.error ?? "Head-to-head radar telemetry unavailable."
          );
        }
        return (await res.json()) as DriverTelemetryRadarResponse;
      })
      .then((payload) => {
        setRadarState({ key: currentKey, data: payload, error: null });
      })
      .catch((err: unknown) => {
        if ((err as { name?: string }).name === "AbortError") return;
        setRadarState({
          key: currentKey,
          data: null,
          error:
            err instanceof Error
              ? err.message
              : "Unable to load driver telemetry radar.",
        });
      });

    return () => controller.abort();
  }, [canQuery, sessionKey, effectiveDriverA, effectiveDriverB]);

  const colorA = driverAMeta?.teamColour ?? "#e10600";
  const rawColorB = driverBMeta?.teamColour ?? "#38bdf8";
  // Ensure teammates with identical team colors stay visually distinct on the radar
  const isSameColour = rawColorB.toLowerCase() === colorA.toLowerCase();
  const colorB = isSameColour ? "#38bdf8" : rawColorB;

  const swapDrivers = () => {
    const prevA = effectiveDriverA;
    const prevB = effectiveDriverB;
    setDriverANum(prevB);
    setDriverBNum(prevA);
  };

  const axes = useMemo(() => data?.axes ?? [], [data]);
  const activeAxis =
    axes.find((a) => a.key === hoveredAxisKey) ?? axes[0] ?? null;

  const geometry = useMemo(() => {
    if (axes.length === 0) return null;
    const step = (Math.PI * 2) / axes.length;

    const vertices = axes.map((axis, idx) => {
      const angle = -Math.PI / 2 + idx * step;
      const outer = polarToCartesian(angle, 100);
      const labelPos = polarToCartesian(angle, 122);
      const ptA = polarToCartesian(angle, axis.driverANorm);
      const ptB = polarToCartesian(angle, axis.driverBNorm);
      return { axis, angle, outer, labelPos, ptA, ptB };
    });

    const ringPolygons = RINGS.map((pct) =>
      vertices
        .map((v) => {
          const p = polarToCartesian(v.angle, pct);
          return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
        })
        .join(" ")
    );

    const polyA = vertices
      .map((v) => `${v.ptA.x.toFixed(1)},${v.ptA.y.toFixed(1)}`)
      .join(" ");
    const polyB = vertices
      .map((v) => `${v.ptB.x.toFixed(1)},${v.ptB.y.toFixed(1)}`)
      .join(" ");

    return { vertices, ringPolygons, polyA, polyB };
  }, [axes]);

  if (timedDrivers.length < 2) {
    return null;
  }

  return (
    <motion.section
      initial={{ opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.08 }}
      transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
      className="hud-glass rounded-2xl p-5 sm:p-6"
    >
      {/* Header & Driver Selectors */}
      <div className="mb-5 flex flex-col gap-4 border-b border-white/[0.08] pb-4 xl:flex-row xl:items-end xl:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <Radar className="h-4 w-4 text-[#e10600]" />
            <h2
              className="text-lg font-bold uppercase tracking-wider text-white"
              style={{ fontFamily: "var(--font-display), sans-serif" }}
            >
              Head-to-Head Telemetry Radar
            </h2>
          </div>
          <p className="mt-0.5 text-xs text-zinc-400">
            Calibrated fastest-lap comparison across throttle commitment, braking deceleration, apex speeds, and V-max
          </p>
        </div>

        <div className="flex flex-wrap items-end gap-2.5">
          <div className="flex flex-col gap-1">
            <label
              htmlFor="radar-driver-a"
              className="font-mono text-[10px] uppercase tracking-wider text-zinc-400"
            >
              Driver A
            </label>
            <select
              id="radar-driver-a"
              value={effectiveDriverA}
              onChange={(e) => setDriverANum(Number(e.target.value))}
              className="min-h-[38px] rounded-xl border border-white/10 bg-[#07090e] px-3 py-1.5 font-mono text-xs font-semibold text-white focus:border-[#e10600] focus:outline-none"
            >
              {timedDrivers.map((d) => (
                <option key={d.driverNumber} value={d.driverNumber}>
                  #{d.driverNumber} {d.acronym} · {formatLapTime(d.bestLap)}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={swapDrivers}
            aria-label="Swap compared drivers"
            className="inline-flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-xl border border-white/10 bg-[#07090e] text-zinc-300 transition-colors hover:border-[#e10600] hover:text-white"
          >
            <ArrowLeftRight className="h-3.5 w-3.5" />
          </button>

          <div className="flex flex-col gap-1">
            <label
              htmlFor="radar-driver-b"
              className="font-mono text-[10px] uppercase tracking-wider text-zinc-400"
            >
              Driver B
            </label>
            <select
              id="radar-driver-b"
              value={effectiveDriverB}
              onChange={(e) => setDriverBNum(Number(e.target.value))}
              className="min-h-[38px] rounded-xl border border-white/10 bg-[#07090e] px-3 py-1.5 font-mono text-xs font-semibold text-white focus:border-[#e10600] focus:outline-none"
            >
              {timedDrivers
                .filter((d) => d.driverNumber !== effectiveDriverA)
                .map((d) => (
                  <option key={d.driverNumber} value={d.driverNumber}>
                    #{d.driverNumber} {d.acronym} · {formatLapTime(d.bestLap)}
                  </option>
                ))}
            </select>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="flex h-[380px] items-center justify-center gap-2.5 rounded-xl border border-white/[0.06] bg-[#06070b]/80 text-sm text-zinc-400">
          <Loader2 className="h-4 w-4 animate-spin text-[#e10600]" />
          <span>Synthesizing head-to-head telemetry signatures...</span>
        </div>
      ) : error ? (
        <div className="flex h-60 items-center justify-center rounded-xl border border-dashed border-white/10 bg-[#06070b]/80 px-6 text-center text-sm text-zinc-400">
          {error}
        </div>
      ) : data && geometry ? (
        <div className="grid gap-6 lg:grid-cols-[1.05fr_1.25fr] lg:items-center">
          {/* Left: Interactive Radar Polygon */}
          <div className="relative flex flex-col items-center rounded-2xl border border-white/[0.07] bg-[#06070b]/90 p-4">
            <div className="mb-2 flex w-full items-center justify-between gap-2 font-mono text-[11px] tabular-nums">
              <span className="inline-flex items-center gap-2 text-zinc-200">
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{
                    backgroundColor: colorA,
                    boxShadow: `0 0 10px ${colorA}`,
                  }}
                />
                <strong className="text-white">{driverAMeta?.acronym}</strong>
                <span className="text-zinc-500">
                  {formatLapTime(data.driverA.lapDuration)}
                </span>
              </span>

              <span className="inline-flex items-center gap-2 text-zinc-200">
                <span className="text-zinc-500">
                  {formatLapTime(data.driverB.lapDuration)}
                </span>
                <strong className="text-white">{driverBMeta?.acronym}</strong>
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{
                    backgroundColor: colorB,
                    boxShadow: `0 0 10px ${colorB}`,
                  }}
                />
              </span>
            </div>

            <svg
              viewBox="0 0 420 380"
              className="h-auto w-full max-w-[420px] select-none"
              role="img"
              aria-label={`Telemetry radar comparing ${driverAMeta?.acronym ?? "Driver A"} and ${driverBMeta?.acronym ?? "Driver B"}`}
            >
              <defs>
                <filter
                  id="radar-glow"
                  x="-20%"
                  y="-20%"
                  width="140%"
                  height="140%"
                >
                  <feGaussianBlur stdDeviation="3.5" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
              </defs>

              {/* Concentric Calibration Rings */}
              {geometry.ringPolygons.map((pts, idx) => (
                <polygon
                  key={RINGS[idx]}
                  points={pts}
                  fill="none"
                  stroke="rgba(255,255,255,0.08)"
                  strokeWidth={idx === geometry.ringPolygons.length - 1 ? 1.2 : 0.8}
                  strokeDasharray={idx < geometry.ringPolygons.length - 1 ? "3 3" : undefined}
                />
              ))}

              {/* Radial Spokes */}
              {geometry.vertices.map(({ axis, outer }) => (
                <line
                  key={axis.key}
                  x1={CX}
                  y1={CY}
                  x2={outer.x}
                  y2={outer.y}
                  stroke={
                    activeAxis?.key === axis.key
                      ? "rgba(225,6,0,0.55)"
                      : "rgba(255,255,255,0.09)"
                  }
                  strokeWidth={activeAxis?.key === axis.key ? 1.4 : 0.9}
                />
              ))}

              {/* Driver B Polygon */}
              <motion.polygon
                initial={{ opacity: 0, scale: 0.7 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
                style={{ transformOrigin: `${CX}px ${CY}px` }}
                points={geometry.polyB}
                fill={colorB}
                fillOpacity={0.18}
                stroke={colorB}
                strokeWidth={2}
                strokeDasharray={isSameColour ? "5 3" : undefined}
                filter="url(#radar-glow)"
              />

              {/* Driver A Polygon */}
              <motion.polygon
                initial={{ opacity: 0, scale: 0.7 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.55, delay: 0.05, ease: [0.16, 1, 0.3, 1] }}
                style={{ transformOrigin: `${CX}px ${CY}px` }}
                points={geometry.polyA}
                fill={colorA}
                fillOpacity={0.24}
                stroke={colorA}
                strokeWidth={2.4}
                filter="url(#radar-glow)"
              />

              {/* Axis Nodes & Interactive Labels */}
              {geometry.vertices.map(({ axis, labelPos, ptA, ptB }) => {
                const isActive = activeAxis?.key === axis.key;
                return (
                  <g
                    key={axis.key}
                    className="cursor-pointer"
                    onMouseEnter={() => setHoveredAxisKey(axis.key)}
                    onClick={() => setHoveredAxisKey(axis.key)}
                  >
                    <circle
                      cx={ptB.x}
                      cy={ptB.y}
                      r={isActive ? 5 : 3.5}
                      fill={colorB}
                      stroke="#050507"
                      strokeWidth="1.5"
                    />
                    <circle
                      cx={ptA.x}
                      cy={ptA.y}
                      r={isActive ? 5.5 : 4}
                      fill={colorA}
                      stroke="#ffffff"
                      strokeWidth="1.5"
                    />
                    <text
                      x={labelPos.x}
                      y={labelPos.y - 3}
                      textAnchor="middle"
                      className={`font-mono text-[9.5px] font-bold uppercase tracking-wider ${
                        isActive ? "fill-white" : "fill-zinc-400"
                      }`}
                    >
                      {axis.shortLabel}
                    </text>
                    <text
                      x={labelPos.x}
                      y={labelPos.y + 9}
                      textAnchor="middle"
                      className="fill-zinc-600 font-mono text-[8px] tabular-nums"
                    >
                      {axis.minBound}–{axis.maxBound}
                      {axis.unit === "%" ? "%" : ""}
                    </text>
                  </g>
                );
              })}
            </svg>

            {/* Focused Axis Readout Footer */}
            {activeAxis && (
              <div className="mt-1 flex w-full items-center justify-between rounded-xl border border-white/[0.07] bg-white/[0.03] px-3.5 py-2 font-mono text-xs tabular-nums">
                <span className="text-zinc-400">{activeAxis.label}</span>
                <div className="flex items-center gap-3">
                  <span style={{ color: colorA }} className="font-bold">
                    {activeAxis.driverAValue} {activeAxis.unit}
                  </span>
                  <span className="text-zinc-600">vs</span>
                  <span style={{ color: colorB }} className="font-bold">
                    {activeAxis.driverBValue} {activeAxis.unit}
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Right: Spotlight Driver Badges + 6-Axis Breakdown */}
          <div className="space-y-4">
            {/* Driver Header Comparison Cards */}
            <div className="grid gap-3 sm:grid-cols-2">
              {[
                {
                  meta: driverAMeta,
                  summary: data.driverA,
                  color: colorA,
                  label: "Driver A",
                },
                {
                  meta: driverBMeta,
                  summary: data.driverB,
                  color: colorB,
                  label: "Driver B",
                },
              ].map((item) => (
                <div
                  key={item.label}
                  className="relative overflow-hidden rounded-xl border border-white/[0.08] bg-[#07090e] p-3.5"
                >
                  <div
                    className="pointer-events-none absolute -right-6 -top-6 h-24 w-24 rounded-full opacity-20 blur-2xl"
                    style={{ backgroundColor: item.color }}
                  />
                  <div className="relative flex items-center gap-3">
                    {item.meta && (
                      <DriverAvatar
                        src={item.meta.headshotUrl}
                        acronym={item.meta.acronym}
                        fullName={item.meta.fullName}
                        teamColour={item.color}
                        size="sm"
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-sm font-bold text-white">
                          {item.meta?.fullName ?? `#${item.summary.driverNumber}`}
                        </span>
                        <span
                          className="font-mono text-xs font-bold tabular-nums"
                          style={{ color: item.color }}
                        >
                          L{item.summary.lapNumber}
                        </span>
                      </div>
                      <div className="mt-0.5 flex items-center justify-between font-mono text-[11px] text-zinc-400 tabular-nums">
                        <span className="truncate">{item.meta?.teamName}</span>
                        <span className="text-zinc-200">
                          {formatLapTime(item.summary.lapDuration)}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* 6-Axis Head-to-Head Metric Bars */}
            <div className="space-y-2.5 rounded-2xl border border-white/[0.07] bg-[#06070b]/85 p-4">
              {axes.map((axis) => {
                const aLeads = axis.delta > 0;
                const bLeads = axis.delta < 0;
                return (
                  <div
                    key={axis.key}
                    onMouseEnter={() => setHoveredAxisKey(axis.key)}
                    className="rounded-lg px-2 py-1.5 transition-colors hover:bg-white/[0.03]"
                  >
                    <div className="flex items-center justify-between font-mono text-[11px] tabular-nums">
                      <span className="font-semibold text-zinc-300">
                        {axis.label}
                      </span>
                      <div className="flex items-center gap-2.5">
                        <span
                          className={
                            aLeads
                              ? "font-bold text-white"
                              : "text-zinc-400"
                          }
                        >
                          {axis.driverAValue} {axis.unit}
                        </span>
                        <span className="text-[10px] text-zinc-600">/</span>
                        <span
                          className={
                            bLeads
                              ? "font-bold text-white"
                              : "text-zinc-400"
                          }
                        >
                          {axis.driverBValue} {axis.unit}
                        </span>
                        <span
                          className={`min-w-[54px] text-right text-[10px] font-bold ${
                            axis.delta === 0
                              ? "text-zinc-500"
                              : aLeads
                                ? "text-emerald-400"
                                : "text-sky-400"
                          }`}
                        >
                          {axis.delta === 0
                            ? "EVEN"
                            : `${axis.delta > 0 ? "+" : ""}${axis.delta}${axis.unit === "%" ? "%" : ""}`}
                        </span>
                      </div>
                    </div>

                    <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                      <div className="flex justify-end overflow-hidden rounded-full bg-white/[0.05] h-1.5">
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{
                            width: `${axis.driverANorm}%`,
                            backgroundColor: colorA,
                          }}
                        />
                      </div>
                      <div className="flex justify-start overflow-hidden rounded-full bg-white/[0.05] h-1.5">
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{
                            width: `${axis.driverBNorm}%`,
                            backgroundColor: colorB,
                          }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}

              {/* Additional Session Summary Footer */}
              <div className="mt-2 grid grid-cols-3 gap-2 border-t border-white/[0.07] pt-3 font-mono text-[10px] text-zinc-400 tabular-nums">
                <div>
                  <span className="text-zinc-500">Brake %: </span>
                  <span className="text-zinc-200">
                    {data.driverA.brakeTimePct}% vs {data.driverB.brakeTimePct}%
                  </span>
                </div>
                <div className="text-center">
                  <span className="text-zinc-500">Avg Speed: </span>
                  <span className="text-zinc-200">
                    {data.driverA.avgSpeed} vs {data.driverB.avgSpeed}
                  </span>
                </div>
                <div className="text-right">
                  <span className="text-zinc-500">Max Decel: </span>
                  <span className="text-zinc-200">
                    -{data.driverA.maxBrakeDecel} vs -{data.driverB.maxBrakeDecel}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </motion.section>
  );
}
