"use client";

import { useMemo, useState } from "react";
import { Gauge, Zap } from "lucide-react";
import { DriverLapSummary } from "@/types/openf1";

type SpeedMetric = "peakSpeedTrap" | "peakI1Speed" | "peakI2Speed" | "avgSpeedTrap";

const METRIC_LABELS: Record<SpeedMetric, { title: string; badge: string; desc: string }> = {
  peakSpeedTrap: {
    title: "Speed Trap (Peak)",
    badge: "ST",
    desc: "Highest recorded velocity through the main straight speed trap",
  },
  peakI1Speed: {
    title: "Intermediate 1 (Peak)",
    badge: "I1",
    desc: "Peak velocity at the Sector 1 intermediate timing line",
  },
  peakI2Speed: {
    title: "Intermediate 2 (Peak)",
    badge: "I2",
    desc: "Peak velocity at the Sector 2 intermediate timing line",
  },
  avgSpeedTrap: {
    title: "Speed Trap (Avg)",
    badge: "AVG",
    desc: "Mean main-straight speed trap across all recorded laps",
  },
};

interface SpeedComparisonChartProps {
  drivers: DriverLapSummary[];
  compact?: boolean;
}

/**
 * Interactive horizontal telemetry bar chart comparing top speeds across drivers.
 */
export function SpeedComparisonChart({
  drivers,
  compact = false,
}: SpeedComparisonChartProps) {
  const [metric, setMetric] = useState<SpeedMetric>("peakSpeedTrap");

  const ranked = useMemo(() => {
    const valid = drivers
      .filter((d) => typeof d[metric] === "number" && (d[metric] ?? 0) > 0)
      .sort((a, b) => (b[metric] ?? 0) - (a[metric] ?? 0));
    return compact ? valid.slice(0, 8) : valid;
  }, [drivers, metric, compact]);

  const maxSpeed = ranked[0]?.[metric] ?? 350;
  const minSpeed = ranked[ranked.length - 1]?.[metric] ?? 280;
  const floor = Math.max(0, minSpeed - 18);
  const span = Math.max(10, maxSpeed - floor);

  return (
    <section className="rounded-2xl border border-[#242936] bg-[#101217]/95 p-5 shadow-xl">
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <Zap className="h-4 w-4 text-[#e10600]" />
            <h2 className="text-base font-bold uppercase tracking-wider text-white">
              Top Speed Comparison
            </h2>
          </div>
          <p className="mt-0.5 text-xs text-zinc-400">
            {METRIC_LABELS[metric].desc}
          </p>
        </div>

        <div className="flex flex-wrap gap-1 rounded-xl border border-[#242936] bg-[#090b0f] p-1">
          {(Object.keys(METRIC_LABELS) as SpeedMetric[]).map((key) => {
            const active = metric === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setMetric(key)}
                className={`rounded-lg px-2.5 py-1 font-mono text-[11px] font-semibold transition ${
                  active
                    ? "bg-[#e10600] text-white"
                    : "text-zinc-400 hover:bg-[#171a22] hover:text-white"
                }`}
              >
                {METRIC_LABELS[key].badge}
              </button>
            );
          })}
        </div>
      </div>

      {ranked.length === 0 ? (
        <div className="flex h-40 items-center justify-center rounded-xl border border-dashed border-[#242936] text-sm text-zinc-500">
          No speed trap readings recorded for this session.
        </div>
      ) : (
        <div className="space-y-2.5">
          {ranked.map((driver, idx) => {
            const speed = driver[metric] ?? 0;
            const delta = speed - maxSpeed;
            const widthPct = Math.max(12, Math.min(100, ((speed - floor) / span) * 100));

            return (
              <div
                key={driver.driverNumber}
                className="group grid grid-cols-[26px_64px_1fr_92px] items-center gap-3 text-xs sm:grid-cols-[28px_130px_1fr_115px]"
              >
                <span className="font-mono text-[11px] font-semibold text-zinc-500 tabular-nums">
                  {String(idx + 1).padStart(2, "0")}
                </span>

                <div className="flex items-center gap-2 overflow-hidden">
                  <span
                    className="h-3.5 w-1 shrink-0 rounded-full"
                    style={{ backgroundColor: driver.teamColour }}
                  />
                  <span className="font-mono font-bold text-white">
                    {driver.acronym}
                  </span>
                  <span className="hidden truncate text-[11px] text-zinc-400 sm:inline">
                    {driver.teamName}
                  </span>
                </div>

                <div className="relative h-6 overflow-hidden rounded-md bg-[#161922]">
                  <div
                    className="flex h-full items-center rounded-md transition-all duration-500"
                    style={{
                      width: `${widthPct}%`,
                      background: `linear-gradient(90deg, ${driver.teamColour}40 0%, ${driver.teamColour}D9 100%)`,
                    }}
                  >
                    {idx === 0 && (
                      <span className="ml-2 inline-flex items-center gap-1 font-mono text-[10px] font-bold uppercase text-white/95">
                        <Gauge className="h-3 w-3" />
                        Fastest
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-baseline justify-end gap-2 font-mono tabular-nums">
                  <span className="text-sm font-bold text-white">{speed}</span>
                  <span className="text-[10px] text-zinc-400">km/h</span>
                  <span
                    className={`hidden text-[10px] sm:inline ${
                      delta === 0 ? "text-emerald-400" : "text-zinc-500"
                    }`}
                  >
                    {delta === 0 ? "TOP" : `${delta}`}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
