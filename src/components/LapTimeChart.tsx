"use client";

import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { Activity, Filter } from "lucide-react";
import { formatLapTime, formatSectorTime, getCompoundStyle } from "@/lib/formatters";
import { DriverLapSummary } from "@/types/openf1";

interface LapTimeChartProps {
  drivers: DriverLapSummary[];
}

/**
 * Interactive SVG lap-time progression area & line chart allowing multi-driver
 * comparison, pit-out/safety-car outlier filtering, and per-lap hover inspection.
 */
export function LapTimeChart({ drivers }: LapTimeChartProps) {
  const timedDrivers = useMemo(
    () => drivers.filter((d) => d.laps.some((l) => l.lapDuration && l.lapDuration > 0)),
    [drivers]
  );

  const [selectedNumbers, setSelectedNumbers] = useState<number[]>(() =>
    timedDrivers.slice(0, 4).map((d) => d.driverNumber)
  );
  const [cleanPaceOnly, setCleanPaceOnly] = useState(true);
  const [hoveredLap, setHoveredLap] = useState<number | null>(null);

  const activeDrivers = useMemo(() => {
    const chosen = timedDrivers.filter((d) => selectedNumbers.includes(d.driverNumber));
    return chosen.length > 0 ? chosen : timedDrivers.slice(0, 3);
  }, [timedDrivers, selectedNumbers]);

  const toggleDriver = (driverNumber: number) => {
    setSelectedNumbers((prev) => {
      if (prev.includes(driverNumber)) {
        return prev.length > 1 ? prev.filter((n) => n !== driverNumber) : prev;
      }
      if (prev.length >= 6) {
        return [...prev.slice(1), driverNumber];
      }
      return [...prev, driverNumber];
    });
  };

  // Compute filtered lap points and chart domain
  const chartModel = useMemo(() => {
    const allPoints: {
      driver: DriverLapSummary;
      points: {
        lapNumber: number;
        duration: number;
        s1: number | null;
        s2: number | null;
        s3: number | null;
        compound: string | null;
        stSpeed: number | null;
      }[];
    }[] = [];

    let minLap = Infinity;
    let maxLap = 0;
    let minTime = Infinity;
    let maxTime = 0;

    for (const driver of activeDrivers) {
      const durations = driver.laps
        .map((l) => l.lapDuration)
        .filter((v): v is number => v !== null && v > 0)
        .sort((a, b) => a - b);

      const median = durations.length > 0 ? durations[Math.floor(durations.length / 2)] : 100;
      const outlierCap = median * 1.09;

      const pts = driver.laps
        .filter((l) => {
          if (!l.lapDuration || l.lapDuration <= 0) return false;
          if (!cleanPaceOnly) return true;
          if (l.isPitOutLap) return false;
          return l.lapDuration <= outlierCap;
        })
        .map((l) => ({
          lapNumber: l.lapNumber,
          duration: l.lapDuration as number,
          s1: l.s1,
          s2: l.s2,
          s3: l.s3,
          compound: l.compound,
          stSpeed: l.stSpeed,
        }));

      for (const p of pts) {
        if (p.lapNumber < minLap) minLap = p.lapNumber;
        if (p.lapNumber > maxLap) maxLap = p.lapNumber;
        if (p.duration < minTime) minTime = p.duration;
        if (p.duration > maxTime) maxTime = p.duration;
      }

      allPoints.push({ driver, points: pts });
    }

    if (!Number.isFinite(minLap)) minLap = 1;
    if (maxLap <= minLap) maxLap = minLap + 1;
    if (!Number.isFinite(minTime)) {
      minTime = 80;
      maxTime = 100;
    }
    const pad = Math.max(0.5, (maxTime - minTime) * 0.08);
    minTime -= pad;
    maxTime += pad;

    return { series: allPoints, minLap, maxLap, minTime, maxTime };
  }, [activeDrivers, cleanPaceOnly]);

  const width = 820;
  const height = 290;
  const padL = 62;
  const padR = 20;
  const padT = 18;
  const padB = 34;
  const innerW = width - padL - padR;
  const innerH = height - padT - padB;

  const toX = (lap: number) =>
    padL +
    ((lap - chartModel.minLap) / Math.max(1, chartModel.maxLap - chartModel.minLap)) *
      innerW;

  const toY = (time: number) =>
    padT +
    innerH -
    ((time - chartModel.minTime) / Math.max(0.1, chartModel.maxTime - chartModel.minTime)) *
      innerH;

  const yTicks = useMemo(() => {
    const count = 5;
    const span = Math.max(0.1, chartModel.maxTime - chartModel.minTime);
    return Array.from({ length: count }, (_, i) => {
      const ratio = i / (count - 1);
      const val = chartModel.minTime + ratio * span;
      const y = padT + innerH - ((val - chartModel.minTime) / span) * innerH;
      return { val, y };
    });
  }, [chartModel, innerH]);

  const xTicks = useMemo(() => {
    const span = chartModel.maxLap - chartModel.minLap;
    const step = Math.max(1, Math.ceil(span / 8));
    const ticks: number[] = [];
    for (let l = chartModel.minLap; l <= chartModel.maxLap; l += step) {
      ticks.push(l);
    }
    return ticks;
  }, [chartModel]);

  const hoveredValues = useMemo(() => {
    if (hoveredLap === null) return [];
    return chartModel.series
      .map(({ driver, points }) => {
        const pt = points.find((p) => p.lapNumber === hoveredLap);
        return pt ? { driver, pt } : null;
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)
      .sort((a, b) => a.pt.duration - b.pt.duration);
  }, [hoveredLap, chartModel.series]);

  return (
    <motion.section
      initial={{ opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.08 }}
      transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
      className="hud-glass flex flex-col rounded-2xl p-5 sm:p-6"
    >
      <div className="mb-4 flex flex-col gap-3 border-b border-white/[0.08] pb-3.5 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-[#e10600]" />
            <h2
              className="text-lg font-bold uppercase tracking-wider text-white"
              style={{ fontFamily: "var(--font-display), sans-serif" }}
            >
              Lap Time Pace Evolution
            </h2>
          </div>
          <p className="mt-0.5 text-xs text-zinc-400">
            Select up to 6 drivers to compare lap-by-lap pace curves and tyre degradation
          </p>
        </div>

        <button
          type="button"
          onClick={() => setCleanPaceOnly((prev) => !prev)}
          className={`inline-flex min-h-[34px] items-center gap-2 self-start whitespace-nowrap shrink-0 rounded-xl border px-3 py-1.5 font-mono text-xs font-medium transition-colors ${
            cleanPaceOnly
              ? "border-[#e10600]/60 bg-[#e10600]/15 text-white"
              : "border-white/10 bg-[#07090e] text-zinc-400 hover:text-white"
          }`}
        >
          <Filter className="h-3.5 w-3.5" />
          {cleanPaceOnly ? "Clean Pace (Pit/SC Hidden)" : "Showing All Laps"}
        </button>
      </div>

      {/* Driver selector buttons */}
      <div className="mb-4 flex flex-wrap gap-1.5">
        {timedDrivers.slice(0, 20).map((driver) => {
          const active = activeDrivers.some(
            (d) => d.driverNumber === driver.driverNumber
          );
          return (
            <button
              key={driver.driverNumber}
              type="button"
              onClick={() => toggleDriver(driver.driverNumber)}
              className={`inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border px-2.5 py-1 font-mono text-xs font-semibold transition-all ${
                active
                  ? "border-white/30 bg-white/[0.08] text-white"
                  : "border-white/[0.06] bg-[#07090e] text-zinc-500 hover:border-white/20 hover:text-zinc-200"
              }`}
            >
              <span
                className="h-2 w-2 rounded-full"
                style={{
                  backgroundColor: active ? driver.teamColour : "#52525b",
                  boxShadow: active ? `0 0 8px ${driver.teamColour}` : "none",
                }}
              />
              <span>{driver.acronym}</span>
            </button>
          );
        })}
      </div>

      {/* SVG Area & Line Chart */}
      <div className="relative overflow-x-auto rounded-xl border border-white/[0.06] bg-[#06070b]/90 p-2">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-auto w-full min-w-[540px] select-none"
          onMouseLeave={() => setHoveredLap(null)}
          onMouseMove={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const relX = ((e.clientX - rect.left) / rect.width) * width;
            const ratio = (relX - padL) / innerW;
            if (ratio < 0 || ratio > 1) {
              setHoveredLap(null);
              return;
            }
            const approxLap = Math.round(
              chartModel.minLap + ratio * (chartModel.maxLap - chartModel.minLap)
            );
            setHoveredLap(approxLap);
          }}
        >
          <defs>
            {chartModel.series.map(({ driver }) => (
              <linearGradient
                key={driver.driverNumber}
                id={`lap-area-${driver.driverNumber}`}
                x1="0"
                y1="0"
                x2="0"
                y2="1"
              >
                <stop offset="0%" stopColor={driver.teamColour} stopOpacity="0.18" />
                <stop offset="100%" stopColor={driver.teamColour} stopOpacity="0" />
              </linearGradient>
            ))}
          </defs>

          {/* Horizontal grid lines & Y labels */}
          {yTicks.map((tick, idx) => (
            <g key={idx}>
              <line
                x1={padL}
                y1={tick.y}
                x2={width - padR}
                y2={tick.y}
                stroke="rgba(255,255,255,0.06)"
                strokeDasharray="3 4"
              />
              <text
                x={padL - 8}
                y={tick.y + 4}
                textAnchor="end"
                className="fill-zinc-500 font-mono text-[10px]"
              >
                {formatLapTime(tick.val)}
              </text>
            </g>
          ))}

          {/* X axis ticks */}
          {xTicks.map((lap) => (
            <text
              key={lap}
              x={toX(lap)}
              y={height - 10}
              textAnchor="middle"
              className="fill-zinc-500 font-mono text-[10px]"
            >
              L{lap}
            </text>
          ))}

          {/* Hover vertical hairline */}
          {hoveredLap !== null && (
            <line
              x1={toX(hoveredLap)}
              y1={padT}
              x2={toX(hoveredLap)}
              y2={height - padB}
              stroke="#e10600"
              strokeWidth="1.2"
              strokeDasharray="3 3"
            />
          )}

          {/* Driver Area & Polylines */}
          {chartModel.series.map(({ driver, points }) => {
            if (points.length === 0) return null;
            const pathD = points
              .map(
                (p, i) =>
                  `${i === 0 ? "M" : "L"} ${toX(p.lapNumber).toFixed(1)} ${toY(
                    p.duration
                  ).toFixed(1)}`
              )
              .join(" ");

            const firstX = toX(points[0].lapNumber).toFixed(1);
            const lastX = toX(points[points.length - 1].lapNumber).toFixed(1);
            const bottomY = (padT + innerH).toFixed(1);
            const areaD = `${pathD} L ${lastX} ${bottomY} L ${firstX} ${bottomY} Z`;

            return (
              <g key={driver.driverNumber}>
                <path
                  d={areaD}
                  fill={`url(#lap-area-${driver.driverNumber})`}
                />
                <path
                  d={pathD}
                  fill="none"
                  stroke={driver.teamColour}
                  strokeWidth="2.3"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
                {hoveredLap !== null &&
                  points
                    .filter((p) => p.lapNumber === hoveredLap)
                    .map((p) => (
                      <circle
                        key={p.lapNumber}
                        cx={toX(p.lapNumber)}
                        cy={toY(p.duration)}
                        r="5"
                        fill={driver.teamColour}
                        stroke="#ffffff"
                        strokeWidth="1.6"
                      />
                    ))}
              </g>
            );
          })}
        </svg>
      </div>

      {/* Interactive lap inspector strip */}
      <div className="mt-3 flex min-h-[42px] flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border border-white/[0.07] bg-[#06070b]/90 px-3.5 py-2 text-xs">
        {hoveredLap !== null && hoveredValues.length > 0 ? (
          <>
            <span className="font-mono font-bold text-[#ff4d45]">
              LAP {hoveredLap}
            </span>
            {hoveredValues.map(({ driver, pt }) => {
              const tyre = getCompoundStyle(pt.compound);
              return (
                <div
                  key={driver.driverNumber}
                  className="flex items-center gap-2 font-mono tabular-nums"
                >
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: driver.teamColour }}
                  />
                  <span className="font-bold text-white">{driver.acronym}</span>
                  <span className="text-zinc-200">
                    {formatLapTime(pt.duration)}
                  </span>
                  {pt.compound && (
                    <span className={`text-[10px] font-bold ${tyre.textClass}`}>
                      ({tyre.short})
                    </span>
                  )}
                  <span className="hidden text-[10px] text-zinc-500 sm:inline">
                    S1 {formatSectorTime(pt.s1)} · S2 {formatSectorTime(pt.s2)} · S3{" "}
                    {formatSectorTime(pt.s3)}
                  </span>
                </div>
              );
            })}
          </>
        ) : (
          <span className="text-zinc-500">
            Hover over the pace curve to inspect lap times, sector splits, and tyre compounds.
          </span>
        )}
      </div>
    </motion.section>
  );
}
