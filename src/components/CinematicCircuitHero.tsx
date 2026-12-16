"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Flag, Pause, Play } from "lucide-react";
import { formatLapTime } from "@/lib/formatters";
import { CircuitMapTelemetryResponse, CircuitTrackPoint } from "@/types/openf1";

interface CinematicCircuitHeroProps {
  circuitMap: CircuitMapTelemetryResponse | null;
  circuitImage?: string | null;
  circuitName: string;
  fastestLapAcronym?: string | null;
  fastestLapDuration?: number | null;
  teamColour?: string | null;
  sectorSplits?: {
    s1: number | null;
    s2: number | null;
    s3: number | null;
  } | null;
  telemetryHref: string;
}

type HeroMapLayer = "sectors" | "speed";

function getSpeedColor(speed: number): string {
  if (speed < 95) return "#f43f5e";
  if (speed < 145) return "#f97316";
  if (speed < 200) return "#eab308";
  if (speed < 260) return "#22c55e";
  return "#06b6d4";
}

function getSectorNumber(
  pct: number,
  cutoffs: { s1End: number; s2End: number }
): 1 | 2 | 3 {
  if (pct <= cutoffs.s1End) return 1;
  if (pct <= cutoffs.s2End) return 2;
  return 3;
}

function getSectorColor(sector: 1 | 2 | 3): string {
  if (sector === 1) return "#ff4d45";
  if (sector === 2) return "#38bdf8";
  return "#facc15";
}

function extractDrsSegments(points: CircuitTrackPoint[]): string[] {
  const paths: string[] = [];
  let start = -1;
  for (let i = 0; i <= points.length; i++) {
    const active = i < points.length && (points[i].drs ?? 0) >= 10;
    if (active && start === -1) {
      start = i;
    } else if (!active && start !== -1) {
      const end = i - 1;
      if (end - start >= 2) {
        const seg = points.slice(start, end + 1);
        paths.push(
          seg.map((p, idx) => `${idx === 0 ? "M" : "L"} ${p.nx} ${p.ny}`).join(" ")
        );
      }
      start = -1;
    }
  }
  return paths;
}

/**
 * Interactive glowing neon 2.5D Circuit Stage for the Hero command center.
 * Highlights Track Sectors (S1, S2, S3), DRS zones, braking zones, and live racing wake.
 */
export function CinematicCircuitHero({
  circuitMap,
  circuitImage,
  circuitName,
  fastestLapAcronym,
  fastestLapDuration,
  teamColour,
  sectorSplits,
  telemetryHref,
}: CinematicCircuitHeroProps) {
  const points = useMemo(() => circuitMap?.points ?? [], [circuitMap]);
  const corners = useMemo(() => circuitMap?.corners ?? [], [circuitMap]);
  const brakingZones = useMemo(() => circuitMap?.brakingZones ?? [], [circuitMap]);

  const [layerMode, setLayerMode] = useState<HeroMapLayer>("sectors");
  const [playing, setPlaying] = useState(true);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!playing || points.length < 2) return;
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) return;

    const timer = window.setInterval(() => {
      setTick((prev) => (prev + 1 >= points.length ? 0 : prev + 1));
    }, 52);
    return () => window.clearInterval(timer);
  }, [playing, points.length]);

  const sectorCutoffs = useMemo(() => {
    const s1 = sectorSplits?.s1;
    const s2 = sectorSplits?.s2;
    const s3 = sectorSplits?.s3;
    if (s1 && s2 && s3 && s1 + s2 + s3 > 0) {
      const total = s1 + s2 + s3;
      return {
        s1End: Math.round((s1 / total) * 100),
        s2End: Math.round(((s1 + s2) / total) * 100),
      };
    }
    return { s1End: 33, s2End: 66 };
  }, [sectorSplits]);

  const drsSegments = useMemo(() => extractDrsSegments(points), [points]);

  const activeIdx = points.length > 0 ? tick % points.length : 0;
  const activePoint = points[activeIdx];
  const accentColour = teamColour || "#e10600";
  const activeSector = activePoint
    ? getSectorNumber(activePoint.pct, sectorCutoffs)
    : 1;

  const fullTrackPath = useMemo(() => {
    if (points.length < 2) return "";
    return (
      points
        .map((p, idx) => `${idx === 0 ? "M" : "L"} ${p.nx} ${p.ny}`)
        .join(" ") + " Z"
    );
  }, [points]);

  const wakePath = useMemo(() => {
    if (points.length < 3) return "";
    const pts = [];
    for (let k = 22; k >= 0; k--) {
      pts.push(points[(activeIdx - k + points.length) % points.length]);
    }
    return pts.map((p, i) => `${i === 0 ? "M" : "L"} ${p.nx} ${p.ny}`).join(" ");
  }, [points, activeIdx]);

  // Compute S1 / S2 / S3 label anchor coordinates along the track
  const sectorAnchors = useMemo(() => {
    if (points.length < 12) return [];
    const targets = [
      { id: "S1", pct: Math.round(sectorCutoffs.s1End * 0.5), color: "#ff4d45" },
      {
        id: "S2",
        pct: Math.round((sectorCutoffs.s1End + sectorCutoffs.s2End) * 0.5),
        color: "#38bdf8",
      },
      {
        id: "S3",
        pct: Math.round((sectorCutoffs.s2End + 100) * 0.5),
        color: "#facc15",
      },
    ];
    return targets.map((t) => {
      const idx = Math.min(
        points.length - 1,
        Math.max(0, Math.round((t.pct / 100) * (points.length - 1)))
      );
      return { ...t, x: points[idx].nx, y: points[idx].ny };
    });
  }, [points, sectorCutoffs]);

  if (!circuitMap || points.length < 4) {
    return (
      <div className="flex flex-col justify-between rounded-2xl border border-white/[0.08] bg-[#06070c]/90 p-6">
        <div className="flex flex-1 items-center justify-center py-6">
          {circuitImage ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={circuitImage}
              alt={circuitName}
              referrerPolicy="no-referrer"
              className="h-44 w-full object-contain opacity-90"
            />
          ) : (
            <Flag className="h-14 w-14 text-zinc-700" />
          )}
        </div>
        <div className="mt-4 flex items-center justify-between border-t border-white/[0.08] pt-3 font-mono text-xs">
          <span className="text-zinc-400">{circuitName}</span>
          {fastestLapDuration && fastestLapAcronym && (
            <span className="font-semibold text-purple-300 tabular-nums">
              Best {formatLapTime(fastestLapDuration)} ({fastestLapAcronym})
            </span>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="relative flex flex-col justify-between overflow-hidden rounded-2xl border border-white/[0.1] bg-[#05060b]/95 p-5 shadow-[0_24px_60px_-24px_rgba(225,6,0,0.28)]">
      {/* Studio spotlight glow */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse at 50% 48%, rgba(225, 6, 0, 0.16) 0%, rgba(56, 189, 248, 0.06) 46%, transparent 78%)",
        }}
      />

      {/* Top HUD Bar */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] tabular-nums">
        <div className="flex items-center gap-2 text-zinc-300">
          {fastestLapAcronym && (
            <span className="font-bold" style={{ color: accentColour }}>
              {fastestLapAcronym}
            </span>
          )}
          <span className="text-zinc-600" aria-hidden="true">·</span>
          <span
            className="font-bold"
            style={{ color: getSectorColor(activeSector) }}
          >
            S{activeSector}
          </span>
          <span className="text-zinc-600" aria-hidden="true">·</span>
          <span className="font-bold text-white">
            {activePoint?.speed ?? 0} km/h
          </span>
          <span className="text-zinc-600" aria-hidden="true">·</span>
          <span className="text-zinc-400">G{activePoint?.gear ?? 0}</span>
          {(activePoint?.drs ?? 0) >= 10 && (
            <>
              <span className="text-zinc-600" aria-hidden="true">·</span>
              <span className="font-bold text-emerald-400">DRS</span>
            </>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <div className="inline-flex rounded-lg border border-white/10 bg-[#080a10] p-0.5 text-[10px]">
            <button
              type="button"
              onClick={() => setLayerMode("sectors")}
              className={`rounded-md px-2 py-1 font-semibold transition-colors ${
                layerMode === "sectors"
                  ? "bg-[#e10600] text-white"
                  : "text-zinc-400 hover:text-white"
              }`}
            >
              Sectors
            </button>
            <button
              type="button"
              onClick={() => setLayerMode("speed")}
              className={`rounded-md px-2 py-1 font-semibold transition-colors ${
                layerMode === "speed"
                  ? "bg-[#e10600] text-white"
                  : "text-zinc-400 hover:text-white"
              }`}
            >
              Speed
            </button>
          </div>

          <button
            type="button"
            onClick={() => setPlaying((prev) => !prev)}
            aria-label={playing ? "Pause lap preview" : "Play lap preview"}
            className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-white/10 bg-[#080a10] text-zinc-300 transition-colors hover:border-zinc-500 hover:text-white"
          >
            {playing ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
          </button>
        </div>
      </div>

      {/* 2.5D Tilted Neon Circuit Stage */}
      <Link
        href={telemetryHref}
        className="group relative z-10 my-2 block overflow-hidden py-2"
        title="Open full interactive circuit telemetry"
      >
        <div
          className="transition-transform duration-500 ease-out group-hover:scale-[1.05]"
          style={{
            transform: "perspective(950px) rotateX(36deg) rotateZ(-4deg) scale(1.03)",
            transformOrigin: "center center",
          }}
        >
          <svg
            viewBox="0 0 800 480"
            className="h-52 w-full select-none sm:h-60"
            role="img"
            aria-label={`Glowing neon circuit telemetry preview for ${circuitName}`}
          >
            <defs>
              <filter
                id="hero-track-bloom"
                x="-25%"
                y="-25%"
                width="150%"
                height="150%"
              >
                <feGaussianBlur stdDeviation="5.5" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>

            {/* Drop shadow depth */}
            {fullTrackPath && (
              <path
                d={fullTrackPath}
                transform="translate(0, 12)"
                fill="none"
                stroke="#000000"
                strokeOpacity="0.75"
                strokeWidth="22"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            )}

            {/* Asphalt track */}
            {fullTrackPath && (
              <path
                d={fullTrackPath}
                fill="none"
                stroke="#151924"
                strokeWidth="18"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            )}

            {/* DRS Zones Neon Emerald Halo */}
            {drsSegments.map((d, idx) => (
              <path
                key={idx}
                d={d}
                fill="none"
                stroke="#10b981"
                strokeWidth="14"
                strokeOpacity="0.34"
                strokeLinecap="round"
                filter="url(#hero-track-bloom)"
              />
            ))}

            {/* Braking zone ribbons */}
            {brakingZones.map((zone) => {
              const seg = points.slice(
                zone.startIndex,
                Math.min(points.length, zone.endIndex + 2)
              );
              if (seg.length < 2) return null;
              const d = seg
                .map((p, i) => `${i === 0 ? "M" : "L"} ${p.nx} ${p.ny}`)
                .join(" ");
              return (
                <path
                  key={zone.id}
                  d={d}
                  fill="none"
                  stroke="#e10600"
                  strokeWidth="11"
                  strokeOpacity="0.55"
                  strokeLinecap="round"
                  filter="url(#hero-track-bloom)"
                />
              );
            })}

            {/* Glowing Sector or Speed Racing Line */}
            {points.slice(0, -1).map((p, idx) => {
              const next = points[idx + 1];
              const stroke =
                layerMode === "sectors"
                  ? getSectorColor(getSectorNumber(p.pct, sectorCutoffs))
                  : getSpeedColor((p.speed + next.speed) / 2);

              return (
                <line
                  key={p.index}
                  x1={p.nx}
                  y1={p.ny}
                  x2={next.nx}
                  y2={next.ny}
                  stroke={stroke}
                  strokeWidth="5.2"
                  strokeLinecap="round"
                />
              );
            })}

            {/* Animated Luminous Racing Line Pulse */}
            {fullTrackPath && (
              <path
                d={fullTrackPath}
                fill="none"
                stroke="#ffffff"
                strokeWidth="2.2"
                strokeOpacity="0.28"
                strokeDasharray="16 28"
              />
            )}

            {/* Luminous trailing wake */}
            {wakePath && (
              <path
                d={wakePath}
                fill="none"
                stroke="#ffffff"
                strokeWidth="6.8"
                strokeOpacity="0.65"
                strokeLinecap="round"
                filter="url(#hero-track-bloom)"
              />
            )}

            {/* Sector Badges on Track */}
            {layerMode === "sectors" &&
              sectorAnchors.map((sec) => (
                <g key={sec.id} transform={`translate(${sec.x}, ${sec.y})`}>
                  <rect
                    x="-13"
                    y="-10"
                    width="26"
                    height="18"
                    rx="5"
                    fill="#050507"
                    fillOpacity="0.92"
                    stroke={sec.color}
                    strokeWidth="1.4"
                  />
                  <text
                    y="2.5"
                    textAnchor="middle"
                    fill={sec.color}
                    className="font-mono text-[9.5px] font-bold"
                  >
                    {sec.id}
                  </text>
                </g>
              ))}

            {/* Animated car beacon */}
            {activePoint && (
              <g transform={`translate(${activePoint.nx}, ${activePoint.ny})`}>
                <circle
                  r="19"
                  fill={accentColour}
                  fillOpacity="0.32"
                  filter="url(#hero-track-bloom)"
                />
                <circle
                  r="7"
                  fill={accentColour}
                  stroke="#ffffff"
                  strokeWidth="2.2"
                />
              </g>
            )}
          </svg>
        </div>
      </Link>

      {/* Bottom Footer Legend & Info */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.08] pt-3 font-mono text-[11px]">
        <div className="flex items-center gap-3 text-zinc-400">
          <span>
            {circuitName} · {corners.length}T
          </span>
          {drsSegments.length > 0 && (
            <span className="text-emerald-400">
              {drsSegments.length} DRS Zones
            </span>
          )}
        </div>
        {fastestLapDuration && fastestLapAcronym && (
          <span className="font-semibold text-purple-300 tabular-nums">
            {formatLapTime(fastestLapDuration)} ({fastestLapAcronym})
          </span>
        )}
      </div>
    </div>
  );
}
