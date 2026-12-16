"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import {
  Box,
  ChevronLeft,
  ChevronRight,
  Compass,
  Loader2,
  MapPin,
  Pause,
  Play,
  RotateCcw,
} from "lucide-react";
import { formatLapTime } from "@/lib/formatters";
import {
  CircuitBrakingZone,
  CircuitComparePoint,
  CircuitCorner,
  CircuitMapTelemetryResponse,
  CircuitTrackPoint,
  DriverLapSummary,
} from "@/types/openf1";

interface CircuitCornerMapProps {
  sessionKey: number;
  drivers: DriverLapSummary[];
  circuitName?: string | null;
}

type ColorMode = "speed" | "sectors" | "pedals" | "gear";
type InspectorTab = "corners" | "braking";
type CameraMode = "cinematic" | "flat";

const SVG_W = 800;
const SVG_H = 480;

function getSectorForPct(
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

function getSpeedColor(speed: number): string {
  if (speed < 95) return "#f43f5e";
  if (speed < 145) return "#f97316";
  if (speed < 200) return "#eab308";
  if (speed < 260) return "#22c55e";
  return "#06b6d4";
}

function getPedalColor(throttle: number, brake: number): string {
  if (brake >= 10) return "#e10600";
  if (throttle >= 85) return "#22c55e";
  if (throttle >= 25) return "#10b981";
  return "#f59e0b";
}

function getGearColor(gear: number): string {
  const palette: Record<number, string> = {
    1: "#f43f5e",
    2: "#fb7185",
    3: "#f97316",
    4: "#eab308",
    5: "#84cc16",
    6: "#22c55e",
    7: "#14b8a6",
    8: "#06b6d4",
  };
  return palette[gear] ?? "#94a3b8";
}

function getCornerClassAccent(cornerClass: CircuitCorner["cornerClass"]): {
  ring: string;
  text: string;
  label: string;
} {
  if (cornerClass === "Slow") {
    return { ring: "#f43f5e", text: "text-rose-400", label: "Slow" };
  }
  if (cornerClass === "Medium") {
    return { ring: "#f59e0b", text: "text-amber-400", label: "Medium" };
  }
  return { ring: "#06b6d4", text: "text-cyan-400", label: "Fast" };
}

function findClosestComparePoint(
  comparePoints: CircuitComparePoint[] | null,
  target: CircuitTrackPoint | undefined
): CircuitComparePoint | null {
  if (!comparePoints || comparePoints.length === 0 || !target) return null;
  let best = comparePoints[0];
  let bestDist = Infinity;
  for (const cp of comparePoints) {
    const d = (cp.nx - target.nx) ** 2 + (cp.ny - target.ny) ** 2;
    if (d < bestDist) {
      bestDist = d;
      best = cp;
    }
  }
  return best;
}

/**
 * Cinematic Interactive Circuit Corner & Braking Zone Map powered by OpenF1
 * `/v1/location` and `/v1/car_data` telemetry. Includes 2.5D broadcast camera
 * perspective, live lap replay with trailing wake, and corner/braking inspection.
 */
export function CircuitCornerMap({
  sessionKey,
  drivers,
  circuitName,
}: CircuitCornerMapProps) {
  const timedDrivers = useMemo(
    () => drivers.filter((d) => d.bestLap !== null),
    [drivers]
  );

  const [selectedDriver, setSelectedDriver] = useState<number>(
    timedDrivers[0]?.driverNumber ?? drivers[0]?.driverNumber ?? 1
  );
  const [selectedLap, setSelectedLap] = useState<number | "fastest">("fastest");
  const [compareDriver, setCompareDriver] = useState<number | "none">("none");

  const [colorMode, setColorMode] = useState<ColorMode>("speed");
  const [cameraMode, setCameraMode] = useState<CameraMode>("cinematic");
  const [showBrakingZones, setShowBrakingZones] = useState(true);
  const [showCornerApexes, setShowCornerApexes] = useState(true);
  const [showDrsZones, setShowDrsZones] = useState(true);
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>("corners");

  const [selectedCornerId, setSelectedCornerId] = useState<string | null>(null);
  const [selectedBrakingId, setSelectedBrakingId] = useState<string | null>(null);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [scrubIndex, setScrubIndex] = useState<number>(0);

  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState<1 | 2>(1);

  const svgRef = useRef<SVGSVGElement | null>(null);

  const effectiveDriver = timedDrivers.some(
    (d) => d.driverNumber === selectedDriver
  )
    ? selectedDriver
    : timedDrivers[0]?.driverNumber ?? drivers[0]?.driverNumber ?? 1;

  const activeDriverMeta = drivers.find(
    (d) => d.driverNumber === effectiveDriver
  );

  const validDriverLaps = useMemo(
    () =>
      (activeDriverMeta?.laps ?? []).filter(
        (l) => l.lapDuration !== null && l.lapDuration > 0 && l.dateStart !== null
      ),
    [activeDriverMeta]
  );

  const effectiveLap =
    selectedLap !== "fastest" &&
    validDriverLaps.some((l) => l.lapNumber === selectedLap)
      ? selectedLap
      : "fastest";

  const effectiveCompare =
    compareDriver !== "none" &&
    compareDriver !== effectiveDriver &&
    timedDrivers.some((d) => d.driverNumber === compareDriver)
      ? compareDriver
      : "none";

  const compareDriverMeta =
    effectiveCompare !== "none"
      ? drivers.find((d) => d.driverNumber === effectiveCompare) ?? null
      : null;

  const requestKey = `${sessionKey}:${effectiveDriver}:${effectiveLap}:${effectiveCompare}`;
  const [mapState, setMapState] = useState<{
    key: string;
    data: CircuitMapTelemetryResponse | null;
    error: string | null;
  }>({ key: "", data: null, error: null });

  const loading = Boolean(
    sessionKey && effectiveDriver && mapState.key !== requestKey
  );
  const data = mapState.key === requestKey ? mapState.data : null;
  const error = mapState.key === requestKey ? mapState.error : null;

  useEffect(() => {
    if (!sessionKey || !effectiveDriver) return;
    const controller = new AbortController();
    const currentKey = `${sessionKey}:${effectiveDriver}:${effectiveLap}:${effectiveCompare}`;

    const qs = new URLSearchParams({
      sessionKey: String(sessionKey),
      driverNumber: String(effectiveDriver),
    });
    if (effectiveLap !== "fastest") {
      qs.set("lapNumber", String(effectiveLap));
    }
    if (effectiveCompare !== "none") {
      qs.set("compareDriverNumber", String(effectiveCompare));
    }

    fetch(`/api/f1/circuit-map?${qs.toString()}`, { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) {
          const body = (await res.json().catch(() => ({}))) as {
            error?: string;
          };
          throw new Error(
            body.error ?? "Circuit location telemetry unavailable for this lap."
          );
        }
        return (await res.json()) as CircuitMapTelemetryResponse;
      })
      .then((payload) => {
        setMapState({ key: currentKey, data: payload, error: null });
        setSelectedCornerId(payload.corners[0]?.id ?? null);
        setSelectedBrakingId(payload.corners[0]?.brakingZoneId ?? null);
        setScrubIndex(0);
        setHoveredIndex(null);
        setIsPlaying(false);
      })
      .catch((err: unknown) => {
        if ((err as { name?: string }).name === "AbortError") return;
        setMapState({
          key: currentKey,
          data: null,
          error:
            err instanceof Error
              ? err.message
              : "Circuit telemetry unavailable for this session.",
        });
      });

    return () => controller.abort();
  }, [sessionKey, effectiveDriver, effectiveLap, effectiveCompare]);

  const points = useMemo(() => data?.points ?? [], [data]);
  const corners = useMemo(() => data?.corners ?? [], [data]);
  const brakingZones = useMemo(() => data?.brakingZones ?? [], [data]);

  // Live Lap Replay Timer
  useEffect(() => {
    if (!isPlaying || points.length < 2) return;
    const intervalMs = playbackSpeed === 2 ? 32 : 64;
    const timer = window.setInterval(() => {
      setScrubIndex((prev) => (prev + 1 >= points.length ? 0 : prev + 1));
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [isPlaying, playbackSpeed, points.length]);

  const clampedScrub =
    points.length > 0
      ? Math.min(points.length - 1, Math.max(0, scrubIndex))
      : 0;
  const activeTrackIndex =
    hoveredIndex !== null && hoveredIndex < points.length
      ? hoveredIndex
      : clampedScrub;
  const activePoint = points[activeTrackIndex];

  // During playback, highlight nearest corner automatically if within 4 samples
  const nearbyCorner = useMemo(() => {
    if (corners.length === 0) return null;
    let best: CircuitCorner | null = null;
    let bestDist = Infinity;
    for (const c of corners) {
      const dist = Math.abs(c.pointIndex - activeTrackIndex);
      if (dist <= 5 && dist < bestDist) {
        best = c;
        bestDist = dist;
      }
    }
    return best;
  }, [corners, activeTrackIndex]);

  const activeCorner =
    (isPlaying && nearbyCorner) ||
    corners.find((c) => c.id === selectedCornerId) ||
    corners[0] ||
    null;

  const activeBrakingZone =
    brakingZones.find((bz) => bz.id === selectedBrakingId) ??
    (activeCorner?.brakingZoneId
      ? brakingZones.find((bz) => bz.id === activeCorner.brakingZoneId) ?? null
      : null);

  const activeComparePoint = useMemo(
    () => findClosestComparePoint(data?.comparePoints ?? null, activePoint),
    [data?.comparePoints, activePoint]
  );

  const activeCornerCompare = useMemo(() => {
    if (!activeCorner || !points[activeCorner.pointIndex]) return null;
    return findClosestComparePoint(
      data?.comparePoints ?? null,
      points[activeCorner.pointIndex]
    );
  }, [activeCorner, data?.comparePoints, points]);

  const fullTrackPath = useMemo(() => {
    if (points.length < 2) return "";
    return (
      points
        .map((p, idx) => `${idx === 0 ? "M" : "L"} ${p.nx} ${p.ny}`)
        .join(" ") + " Z"
    );
  }, [points]);

  // Compute S1 / S2 / S3 track percentage cutoffs from the lap's sector splits
  const sectorCutoffs = useMemo(() => {
    const lapEntry = activeDriverMeta?.laps.find(
      (l) => l.lapNumber === data?.lapNumber
    );
    const s1 = lapEntry?.s1 ?? activeDriverMeta?.bestS1 ?? null;
    const s2 = lapEntry?.s2 ?? activeDriverMeta?.bestS2 ?? null;
    const s3 = lapEntry?.s3 ?? activeDriverMeta?.bestS3 ?? null;
    if (s1 && s2 && s3 && s1 + s2 + s3 > 0) {
      const total = s1 + s2 + s3;
      return {
        s1End: Math.round((s1 / total) * 100),
        s2End: Math.round(((s1 + s2) / total) * 100),
      };
    }
    return { s1End: 33, s2End: 66 };
  }, [activeDriverMeta, data?.lapNumber]);

  const drsZones = useMemo(() => {
    const segments: { id: string; path: string; midX: number; midY: number }[] = [];
    let start = -1;
    for (let i = 0; i <= points.length; i++) {
      const active = i < points.length && (points[i].drs ?? 0) >= 10;
      if (active && start === -1) {
        start = i;
      } else if (!active && start !== -1) {
        const end = i - 1;
        if (end - start >= 2) {
          const seg = points.slice(start, end + 1);
          const mid = seg[Math.floor(seg.length / 2)];
          segments.push({
            id: `DRS${segments.length + 1}`,
            path: seg
              .map((p, idx) => `${idx === 0 ? "M" : "L"} ${p.nx} ${p.ny}`)
              .join(" "),
            midX: mid.nx,
            midY: mid.ny,
          });
        }
        start = -1;
      }
    }
    return segments;
  }, [points]);

  const sectorAnchors = useMemo(() => {
    if (points.length < 12) return [];
    const specs = [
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
    return specs.map((s) => {
      const idx = Math.min(
        points.length - 1,
        Math.max(0, Math.round((s.pct / 100) * (points.length - 1)))
      );
      return { ...s, x: points[idx].nx, y: points[idx].ny };
    });
  }, [points, sectorCutoffs]);

  // Trailing wake path behind the active car position for cinematic motion feel
  const wakePath = useMemo(() => {
    if (points.length < 3) return "";
    const wakeLen = 22;
    const pts: CircuitTrackPoint[] = [];
    for (let k = wakeLen; k >= 0; k--) {
      const idx = (activeTrackIndex - k + points.length) % points.length;
      pts.push(points[idx]);
    }
    return pts
      .map((p, idx) => `${idx === 0 ? "M" : "L"} ${p.nx} ${p.ny}`)
      .join(" ");
  }, [points, activeTrackIndex]);

  const startFinishGeometry = useMemo(() => {
    if (points.length < 3) return null;
    const p0 = points[0];
    const p1 = points[1];
    const dx = p1.nx - p0.nx;
    const dy = p1.ny - p0.ny;
    const len = Math.max(0.001, Math.hypot(dx, dy));
    const ux = dx / len;
    const uy = dy / len;
    const px = -uy;
    const py = ux;
    return {
      x1: p0.nx - px * 11,
      y1: p0.ny - py * 11,
      x2: p0.nx + px * 11,
      y2: p0.ny + py * 11,
      arrowX: p0.nx + ux * 18,
      arrowY: p0.ny + uy * 18,
      angleDeg: (Math.atan2(dy, dx) * 180) / Math.PI,
    };
  }, [points]);

  const selectCorner = (corner: CircuitCorner) => {
    setIsPlaying(false);
    setSelectedCornerId(corner.id);
    setSelectedBrakingId(corner.brakingZoneId);
    setScrubIndex(corner.pointIndex);
    setHoveredIndex(null);
  };

  const selectBrakingZone = (zone: CircuitBrakingZone) => {
    setIsPlaying(false);
    setSelectedBrakingId(zone.id);
    const linked = corners.find((c) => c.brakingZoneId === zone.id);
    if (linked) {
      setSelectedCornerId(linked.id);
    }
    setScrubIndex(zone.startIndex);
    setHoveredIndex(null);
  };

  const stepCorner = (dir: -1 | 1) => {
    if (corners.length === 0) return;
    const idx = corners.findIndex((c) => c.id === activeCorner?.id);
    const nextIdx =
      idx === -1 ? 0 : (idx + dir + corners.length) % corners.length;
    selectCorner(corners[nextIdx]);
  };

  const handleSvgPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!svgRef.current || points.length === 0) return;
    const rect = svgRef.current.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    const svgX = ((e.clientX - rect.left) / rect.width) * SVG_W;
    const svgY = ((e.clientY - rect.top) / rect.height) * SVG_H;

    let closestIdx = 0;
    let closestDist = Infinity;
    for (let i = 0; i < points.length; i++) {
      const dx = points[i].nx - svgX;
      const dy = points[i].ny - svgY;
      const d = dx * dx + dy * dy;
      if (d < closestDist) {
        closestDist = d;
        closestIdx = i;
      }
    }
    setHoveredIndex(closestIdx);
  };

  const fastestCorner = useMemo(() => {
    if (corners.length === 0) return null;
    return corners.reduce((max, c) => (c.apexSpeed > max.apexSpeed ? c : max));
  }, [corners]);

  const slowestCorner = useMemo(() => {
    if (corners.length === 0) return null;
    return corners.reduce((min, c) => (c.apexSpeed < min.apexSpeed ? c : min));
  }, [corners]);

  const heaviestBrake = useMemo(() => {
    if (brakingZones.length === 0) return null;
    return brakingZones.reduce((max, b) =>
      b.speedDelta > max.speedDelta ? b : max
    );
  }, [brakingZones]);

  const maxLapSpeed = useMemo(
    () => Math.max(320, ...points.map((p) => p.speed)),
    [points]
  );

  const teamColour = activeDriverMeta?.teamColour ?? "#e10600";

  return (
    <motion.section
      initial={{ opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.06 }}
      transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
      className="hud-glass rounded-2xl p-5 sm:p-6"
    >
      {/* Header & Telemetry Controls */}
      <div className="mb-4 flex flex-col gap-4 border-b border-white/[0.08] pb-4 xl:flex-row xl:items-end xl:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <Compass className="h-4 w-4 text-[#e10600]" />
            <h2
              className="text-lg font-bold uppercase tracking-wider text-white"
              style={{ fontFamily: "var(--font-display), sans-serif" }}
            >
              Circuit Sector, DRS &amp; Braking Map
            </h2>
          </div>
          <p className="mt-1 text-xs text-zinc-400">
            {circuitName ? `${circuitName} · ` : ""}
            Corner apex speeds, deceleration zones, and live lap trace from OpenF1 telemetry
          </p>
        </div>

        <div className="flex flex-wrap items-end gap-3">
          <div className="flex flex-col gap-1">
            <label
              htmlFor="map-driver-select"
              className="font-mono text-[10px] uppercase tracking-wider text-zinc-400"
            >
              Primary Driver
            </label>
            <select
              id="map-driver-select"
              value={effectiveDriver}
              onChange={(e) => {
                setSelectedDriver(Number(e.target.value));
                setSelectedLap("fastest");
              }}
              className="min-h-[38px] rounded-xl border border-[#242936] bg-[#090b0f] px-3 py-1.5 font-mono text-xs font-semibold text-white focus:border-[#e10600] focus:outline-none"
            >
              {timedDrivers.map((d) => (
                <option key={d.driverNumber} value={d.driverNumber}>
                  #{d.driverNumber} {d.acronym} · {formatLapTime(d.bestLap)}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-1">
            <label
              htmlFor="map-lap-select"
              className="font-mono text-[10px] uppercase tracking-wider text-zinc-400"
            >
              Lap
            </label>
            <select
              id="map-lap-select"
              value={effectiveLap}
              onChange={(e) =>
                setSelectedLap(
                  e.target.value === "fastest" ? "fastest" : Number(e.target.value)
                )
              }
              className="min-h-[38px] rounded-xl border border-[#242936] bg-[#090b0f] px-3 py-1.5 font-mono text-xs font-semibold text-white focus:border-[#e10600] focus:outline-none"
            >
              <option value="fastest">
                Fastest ({formatLapTime(activeDriverMeta?.bestLap ?? null)})
              </option>
              {validDriverLaps.map((l) => (
                <option key={l.lapNumber} value={l.lapNumber}>
                  Lap {l.lapNumber} · {formatLapTime(l.lapDuration)}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-1">
            <label
              htmlFor="map-compare-select"
              className="font-mono text-[10px] uppercase tracking-wider text-zinc-400"
            >
              Compare Apexes
            </label>
            <select
              id="map-compare-select"
              value={effectiveCompare}
              onChange={(e) =>
                setCompareDriver(
                  e.target.value === "none" ? "none" : Number(e.target.value)
                )
              }
              className="min-h-[38px] rounded-xl border border-[#242936] bg-[#090b0f] px-3 py-1.5 font-mono text-xs font-semibold text-white focus:border-[#e10600] focus:outline-none"
            >
              <option value="none">No comparison</option>
              {timedDrivers
                .filter((d) => d.driverNumber !== effectiveDriver)
                .map((d) => (
                  <option key={d.driverNumber} value={d.driverNumber}>
                    vs #{d.driverNumber} {d.acronym} ({formatLapTime(d.bestLap)})
                  </option>
                ))}
            </select>
          </div>
        </div>
      </div>

      {/* Mode & Camera Toolbar */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div
            className="inline-flex items-center gap-1 rounded-xl border border-[#1f2430] bg-[#090b0f] p-1"
            role="group"
            aria-label="Track color channel"
          >
            {(
              [
                { id: "speed", label: "Speed" },
                { id: "sectors", label: "S1 / S2 / S3" },
                { id: "pedals", label: "Pedals" },
                { id: "gear", label: "Gears" },
              ] as const
            ).map((mode) => (
              <button
                key={mode.id}
                type="button"
                onClick={() => setColorMode(mode.id)}
                className={`whitespace-nowrap shrink-0 rounded-lg px-3 py-1.5 font-mono text-xs font-semibold transition-colors ${
                  colorMode === mode.id
                    ? "bg-[#e10600] text-white"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                {mode.label}
              </button>
            ))}
          </div>

          {/* 2.5D Cinematic vs 2D Flat Camera Switch */}
          <div
            className="inline-flex items-center gap-1 rounded-xl border border-[#1f2430] bg-[#090b0f] p-1"
            role="group"
            aria-label="Camera perspective"
          >
            <button
              type="button"
              onClick={() => setCameraMode("cinematic")}
              className={`inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg px-3 py-1.5 font-mono text-xs font-semibold transition-colors ${
                cameraMode === "cinematic"
                  ? "bg-[#1a202e] text-white"
                  : "text-zinc-400 hover:text-white"
              }`}
            >
              <Box className="h-3.5 w-3.5 text-[#e10600]" />
              2.5D Broadcast
            </button>
            <button
              type="button"
              onClick={() => setCameraMode("flat")}
              className={`whitespace-nowrap shrink-0 rounded-lg px-3 py-1.5 font-mono text-xs font-semibold transition-colors ${
                cameraMode === "flat"
                  ? "bg-[#1a202e] text-white"
                  : "text-zinc-400 hover:text-white"
              }`}
            >
              Top-Down
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowDrsZones((prev) => !prev)}
            className={`whitespace-nowrap shrink-0 rounded-xl border px-3 py-1.5 font-mono text-xs font-semibold transition-colors ${
              showDrsZones
                ? "border-emerald-500/60 bg-emerald-500/15 text-white"
                : "border-[#1f2430] bg-[#090b0f] text-zinc-400 hover:text-white"
            }`}
          >
            DRS Zones ({drsZones.length})
          </button>
          <button
            type="button"
            onClick={() => setShowBrakingZones((prev) => !prev)}
            className={`whitespace-nowrap shrink-0 rounded-xl border px-3 py-1.5 font-mono text-xs font-semibold transition-colors ${
              showBrakingZones
                ? "border-[#e10600]/60 bg-[#e10600]/15 text-white"
                : "border-[#1f2430] bg-[#090b0f] text-zinc-400 hover:text-white"
            }`}
          >
            Braking ({brakingZones.length})
          </button>
          <button
            type="button"
            onClick={() => setShowCornerApexes((prev) => !prev)}
            className={`whitespace-nowrap shrink-0 rounded-xl border px-3 py-1.5 font-mono text-xs font-semibold transition-colors ${
              showCornerApexes
                ? "border-cyan-500/50 bg-cyan-500/15 text-white"
                : "border-[#1f2430] bg-[#090b0f] text-zinc-400 hover:text-white"
            }`}
          >
            Apexes ({corners.length})
          </button>
        </div>
      </div>

      {loading ? (
        <div className="flex h-[460px] items-center justify-center gap-2.5 rounded-xl border border-[#1f2430] bg-[#06080c] text-sm text-zinc-400">
          <Loader2 className="h-4 w-4 animate-spin text-[#e10600]" />
          <span>Aligning circuit GPS coordinates with car telemetry...</span>
        </div>
      ) : error ? (
        <div className="flex h-64 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-[#1f2430] bg-[#06080c] px-6 text-center">
          <MapPin className="h-6 w-6 text-zinc-600" />
          <p className="text-sm font-medium text-zinc-300">{error}</p>
          <p className="max-w-md text-xs text-zinc-500">
            Select another timed driver or session above to inspect corner apex speeds and braking zones.
          </p>
        </div>
      ) : data && points.length > 0 ? (
        <div className="grid gap-5 lg:grid-cols-[1.6fr_1fr] lg:items-start">
          {/* Left Main Stage: Cinematic Broadcast Circuit Canvas */}
          <div className="space-y-3">
            <div className="relative overflow-hidden rounded-2xl border border-[#1f2430] bg-[#050609]">
              {/* Atmospheric Broadcast Spotlight Backdrop */}
              <div
                className="pointer-events-none absolute inset-0"
                style={{
                  background:
                    "radial-gradient(ellipse at 50% 45%, rgba(225, 6, 0, 0.11) 0%, rgba(6, 182, 212, 0.05) 45%, transparent 78%)",
                }}
              />

              {/* Top Broadcast Telemetry Header Strip */}
              <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 border-b border-[#161a24] bg-[#080a0f]/90 px-4 py-2.5 font-mono text-[11px] tabular-nums backdrop-blur-sm">
                <div className="flex flex-wrap items-center gap-2.5 text-zinc-200">
                  <span
                    className="font-bold"
                    style={{ color: teamColour }}
                  >
                    {activeDriverMeta?.acronym ?? `#${data.driverNumber}`} L{data.lapNumber}
                  </span>
                  <span className="text-zinc-600" aria-hidden="true">/</span>
                  <span>
                    <strong className="text-sm text-white">
                      {activePoint?.speed ?? 0}
                    </strong>{" "}
                    <span className="text-zinc-500">km/h</span>
                  </span>
                  <span className="text-zinc-600" aria-hidden="true">·</span>
                  <span>
                    <span className="text-zinc-500">G</span>
                    <strong className="text-white">{activePoint?.gear ?? 0}</strong>
                  </span>
                  <span className="text-zinc-600" aria-hidden="true">·</span>
                  <span className="text-zinc-400">
                    {(activePoint?.rpm ?? 0).toLocaleString()} RPM
                  </span>
                  {(activePoint?.drs ?? 0) >= 10 && (
                    <>
                      <span className="text-zinc-600" aria-hidden="true">·</span>
                      <span className="font-bold text-emerald-400">DRS OPEN</span>
                    </>
                  )}
                </div>

                <div className="flex items-center gap-2.5 text-zinc-400">
                  {activeComparePoint && compareDriverMeta && activePoint && (
                    <>
                      <span className="text-zinc-300">
                        vs {compareDriverMeta.acronym}: {activeComparePoint.speed} km/h (
                        <span
                          className={
                            activePoint.speed - activeComparePoint.speed >= 0
                              ? "text-emerald-400"
                              : "text-rose-400"
                          }
                        >
                          {activePoint.speed - activeComparePoint.speed >= 0 ? "+" : ""}
                          {activePoint.speed - activeComparePoint.speed}
                        </span>
                        )
                      </span>
                      <span className="text-zinc-600" aria-hidden="true">·</span>
                    </>
                  )}
                  <span>
                    {activePoint?.distMeters.toLocaleString()} /{" "}
                    {data.trackLengthMeters.toLocaleString()} m
                  </span>
                </div>
              </div>

              {/* 2.5D Perspective Stage Wrapper */}
              <div className="relative overflow-hidden py-2">
                {/* Subtle studio viewfinder framing corners */}
                <div className="pointer-events-none absolute left-3 top-3 h-4 w-4 border-l border-t border-white/20" />
                <div className="pointer-events-none absolute right-3 top-3 h-4 w-4 border-r border-t border-white/20" />
                <div className="pointer-events-none absolute bottom-3 left-3 h-4 w-4 border-b border-l border-white/20" />
                <div className="pointer-events-none absolute bottom-3 right-3 h-4 w-4 border-b border-r border-white/20" />

                <div
                  className="transition-transform duration-500 ease-out motion-reduce:transition-none"
                  style={{
                    transform:
                      cameraMode === "cinematic"
                        ? "perspective(1150px) rotateX(36deg) rotateZ(-4deg) scale(1.04)"
                        : "perspective(1150px) rotateX(0deg) rotateZ(0deg) scale(1)",
                    transformOrigin: "center center",
                  }}
                >
                  <svg
                    ref={svgRef}
                    viewBox={`0 0 ${SVG_W} ${SVG_H}`}
                    onPointerMove={handleSvgPointerMove}
                    onPointerLeave={() => setHoveredIndex(null)}
                    className="h-auto w-full cursor-crosshair select-none touch-none"
                    role="img"
                    aria-label={`Interactive cinematic circuit telemetry map for ${circuitName ?? "session circuit"}`}
                  >
                    <defs>
                      <pattern
                        id="circuit-grid-cinematic"
                        width="40"
                        height="40"
                        patternUnits="userSpaceOnUse"
                      >
                        <path
                          d="M 40 0 L 0 0 0 40"
                          fill="none"
                          stroke="#141925"
                          strokeWidth="0.7"
                        />
                      </pattern>
                      <filter
                        id="track-bloom"
                        x="-20%"
                        y="-20%"
                        width="140%"
                        height="140%"
                      >
                        <feGaussianBlur stdDeviation="4.5" result="blur" />
                        <feMerge>
                          <feMergeNode in="blur" />
                          <feMergeNode in="SourceGraphic" />
                        </feMerge>
                      </filter>
                    </defs>

                    <rect
                      width={SVG_W}
                      height={SVG_H}
                      fill="url(#circuit-grid-cinematic)"
                      opacity="0.75"
                    />

                    {/* Elevated shadow base beneath the track for 3D depth */}
                    {fullTrackPath && (
                      <path
                        d={fullTrackPath}
                        transform="translate(0, 10)"
                        fill="none"
                        stroke="#000000"
                        strokeOpacity="0.65"
                        strokeWidth="18"
                        strokeLinejoin="round"
                        strokeLinecap="round"
                      />
                    )}

                    {/* Track Asphalt Base Ribbon */}
                    {fullTrackPath && (
                      <path
                        d={fullTrackPath}
                        fill="none"
                        stroke="#191f2e"
                        strokeWidth="15"
                        strokeLinejoin="round"
                        strokeLinecap="round"
                      />
                    )}

                    {/* DRS Zone Neon Ribbons */}
                    {showDrsZones &&
                      drsZones.map((drs) => (
                        <g key={drs.id} className="pointer-events-none">
                          <path
                            d={drs.path}
                            fill="none"
                            stroke="#10b981"
                            strokeWidth="13.5"
                            strokeOpacity="0.32"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            filter="url(#track-bloom)"
                          />
                          <rect
                            x={drs.midX - 15}
                            y={drs.midY - 20}
                            width="30"
                            height="14"
                            rx="4"
                            fill="#050507"
                            fillOpacity="0.9"
                            stroke="#10b981"
                            strokeWidth="1"
                          />
                          <text
                            x={drs.midX}
                            y={drs.midY - 10}
                            textAnchor="middle"
                            className="fill-emerald-400 font-mono text-[8px] font-bold"
                          >
                            DRS
                          </text>
                        </g>
                      ))}

                    {/* Braking Zone Highlight Ribbons with Bloom */}
                    {showBrakingZones &&
                      brakingZones.map((zone) => {
                        const segPts = points.slice(
                          zone.startIndex,
                          Math.min(points.length, zone.endIndex + 2)
                        );
                        if (segPts.length < 2) return null;
                        const d = segPts
                          .map((p, i) => `${i === 0 ? "M" : "L"} ${p.nx} ${p.ny}`)
                          .join(" ");
                        const isSelected = activeBrakingZone?.id === zone.id;

                        return (
                          <g
                            key={zone.id}
                            className="cursor-pointer"
                            onClick={(e) => {
                              e.stopPropagation();
                              selectBrakingZone(zone);
                            }}
                          >
                            <path
                              d={d}
                              fill="none"
                              stroke={isSelected ? "#ff4d45" : "#e10600"}
                              strokeWidth={isSelected ? 13 : 9.5}
                              strokeOpacity={isSelected ? 0.92 : 0.55}
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              filter="url(#track-bloom)"
                            />
                          </g>
                        );
                      })}

                    {/* Color-Coded Telemetry Racing Line */}
                    {points.slice(0, -1).map((p, idx) => {
                      const next = points[idx + 1];
                      const stroke =
                        colorMode === "speed"
                          ? getSpeedColor((p.speed + next.speed) / 2)
                          : colorMode === "sectors"
                            ? getSectorColor(getSectorForPct(p.pct, sectorCutoffs))
                            : colorMode === "pedals"
                              ? getPedalColor(p.throttle, p.brake)
                              : getGearColor(p.gear);

                      return (
                        <line
                          key={p.index}
                          x1={p.nx}
                          y1={p.ny}
                          x2={next.nx}
                          y2={next.ny}
                          stroke={stroke}
                          strokeWidth="4.6"
                          strokeLinecap="round"
                        />
                      );
                    })}

                    {/* Animated Racing Line Stream Pulse */}
                    {fullTrackPath && (
                      <motion.path
                        d={fullTrackPath}
                        fill="none"
                        stroke="#ffffff"
                        strokeWidth="2"
                        strokeOpacity="0.32"
                        strokeDasharray="14 28"
                        strokeLinecap="round"
                        initial={{ strokeDashoffset: 42 }}
                        animate={{ strokeDashoffset: 0 }}
                        transition={{
                          duration: 1.6,
                          repeat: Infinity,
                          ease: "linear",
                        }}
                        className="pointer-events-none"
                      />
                    )}

                    {/* Sector Markers when Sectors Mode Active */}
                    {colorMode === "sectors" &&
                      sectorAnchors.map((sec) => (
                        <g
                          key={sec.id}
                          transform={`translate(${sec.x}, ${sec.y})`}
                          className="pointer-events-none"
                        >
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
                            className="font-mono text-[9px] font-bold"
                          >
                            {sec.id}
                          </text>
                        </g>
                      ))}

                    {/* Luminous Trailing Wake Behind Live Car */}
                    {wakePath && (
                      <path
                        d={wakePath}
                        fill="none"
                        stroke="#ffffff"
                        strokeWidth="5.5"
                        strokeOpacity="0.45"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        filter="url(#track-bloom)"
                        className="pointer-events-none"
                      />
                    )}

                    {/* Start / Finish Line & Direction Indicator */}
                    {startFinishGeometry && (
                      <g>
                        <line
                          x1={startFinishGeometry.x1}
                          y1={startFinishGeometry.y1}
                          x2={startFinishGeometry.x2}
                          y2={startFinishGeometry.y2}
                          stroke="#ffffff"
                          strokeWidth="3.2"
                          strokeDasharray="3 2"
                        />
                        <g
                          transform={`translate(${startFinishGeometry.arrowX}, ${startFinishGeometry.arrowY}) rotate(${startFinishGeometry.angleDeg})`}
                        >
                          <polygon
                            points="-5,-4 6,0 -5,4"
                            fill="#ffffff"
                            fillOpacity="0.95"
                          />
                        </g>
                        <text
                          x={points[0].nx}
                          y={points[0].ny - 15}
                          textAnchor="middle"
                          className="fill-zinc-300 font-mono text-[9px] font-bold uppercase"
                        >
                          S/F
                        </text>
                      </g>
                    )}

                    {/* Corner Apex Markers */}
                    {showCornerApexes &&
                      corners.map((corner) => {
                        const isSelected = activeCorner?.id === corner.id;
                        const accent = getCornerClassAccent(corner.cornerClass);

                        return (
                          <g
                            key={corner.id}
                            transform={`translate(${corner.nx}, ${corner.ny})`}
                            onClick={(e) => {
                              e.stopPropagation();
                              selectCorner(corner);
                            }}
                            className="cursor-pointer"
                          >
                            {isSelected && (
                              <circle
                                r="16"
                                fill={accent.ring}
                                fillOpacity="0.16"
                                stroke="#ffffff"
                                strokeOpacity="0.7"
                                strokeWidth="1.5"
                              />
                            )}
                            <circle
                              r={isSelected ? 10.5 : 8.5}
                              fill="#07090d"
                              stroke={isSelected ? "#ffffff" : accent.ring}
                              strokeWidth={isSelected ? 2.4 : 1.8}
                            />
                            <text
                              y="3.2"
                              textAnchor="middle"
                              className="fill-white font-mono text-[8.5px] font-bold"
                            >
                              {corner.turnNumber}
                            </text>
                          </g>
                        );
                      })}

                    {/* Active Car Beacon with Halo */}
                    {activePoint && (
                      <g
                        transform={`translate(${activePoint.nx}, ${activePoint.ny})`}
                        className="pointer-events-none"
                      >
                        <circle
                          r="16"
                          fill={teamColour}
                          fillOpacity="0.22"
                          filter="url(#track-bloom)"
                        />
                        <circle
                          r="11"
                          fill="none"
                          stroke="#ffffff"
                          strokeOpacity="0.7"
                          strokeWidth="1.4"
                          strokeDasharray="3 2"
                        />
                        <circle
                          r="5"
                          fill={teamColour}
                          stroke="#ffffff"
                          strokeWidth="1.8"
                        />
                      </g>
                    )}

                    {/* Selected Corner Floating Callout */}
                    {activeCorner && (
                      <g
                        transform={`translate(${Math.min(
                          SVG_W - 135,
                          Math.max(12, activeCorner.nx + 14)
                        )}, ${Math.max(26, activeCorner.ny - 14)})`}
                        className="pointer-events-none"
                      >
                        <rect
                          x="0"
                          y="-16"
                          width="120"
                          height="24"
                          rx="6"
                          fill="#07090d"
                          fillOpacity="0.94"
                          stroke="#30384a"
                          strokeWidth="1"
                        />
                        <text
                          x="8"
                          y="0"
                          className="fill-white font-mono text-[10px] font-bold"
                        >
                          {activeCorner.label} · {activeCorner.apexSpeed} km/h
                        </text>
                      </g>
                    )}
                  </svg>
                </div>
              </div>

              {/* Live Broadcast Pedal & Speed Bars Overlay */}
              <div className="relative z-10 grid grid-cols-3 gap-3 border-t border-[#161a24] bg-[#080a0f]/95 px-4 py-2.5 font-mono text-[11px] tabular-nums">
                <div>
                  <div className="flex items-center justify-between text-zinc-400">
                    <span>SPEED</span>
                    <span className="font-bold text-white">
                      {activePoint?.speed ?? 0} km/h
                    </span>
                  </div>
                  <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[#171c28]">
                    <div
                      className="h-full rounded-full bg-cyan-400 transition-all duration-75"
                      style={{
                        width: `${Math.min(
                          100,
                          Math.round(((activePoint?.speed ?? 0) / maxLapSpeed) * 100)
                        )}%`,
                      }}
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between text-zinc-400">
                    <span>THROTTLE</span>
                    <span className="font-bold text-emerald-400">
                      {activePoint?.throttle ?? 0}%
                    </span>
                  </div>
                  <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[#171c28]">
                    <div
                      className="h-full rounded-full bg-emerald-500 transition-all duration-75"
                      style={{ width: `${activePoint?.throttle ?? 0}%` }}
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between text-zinc-400">
                    <span>BRAKE</span>
                    <span
                      className={`font-bold ${
                        (activePoint?.brake ?? 0) > 0
                          ? "text-[#ff4d45]"
                          : "text-zinc-500"
                      }`}
                    >
                      {activePoint?.brake ?? 0}%
                    </span>
                  </div>
                  <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[#171c28]">
                    <div
                      className="h-full rounded-full bg-[#e10600] transition-all duration-75"
                      style={{ width: `${activePoint?.brake ?? 0}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* Lap Replay & Scrubber Transport Bar */}
              <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 border-t border-[#161a24] bg-[#0a0c12] px-4 py-2.5">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setHoveredIndex(null);
                      setIsPlaying((prev) => !prev);
                    }}
                    className="inline-flex min-h-[36px] items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg bg-[#e10600] px-3 py-1.5 font-mono text-xs font-semibold text-white transition-colors hover:bg-[#c80500]"
                  >
                    {isPlaying ? (
                      <>
                        <Pause className="h-3.5 w-3.5" />
                        Pause
                      </>
                    ) : (
                      <>
                        <Play className="h-3.5 w-3.5" />
                        Replay Lap
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setPlaybackSpeed((prev) => (prev === 1 ? 2 : 1))
                    }
                    className="inline-flex min-h-[36px] items-center whitespace-nowrap shrink-0 rounded-lg border border-[#242936] bg-[#121620] px-2.5 py-1 font-mono text-[11px] font-semibold text-zinc-200 transition-colors hover:border-zinc-500 hover:text-white"
                  >
                    {playbackSpeed}x
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setIsPlaying(false);
                      setHoveredIndex(null);
                      setScrubIndex(0);
                    }}
                    aria-label="Reset lap position"
                    className="inline-flex min-h-[36px] items-center justify-center rounded-lg border border-[#242936] bg-[#121620] px-2.5 py-1 text-zinc-300 transition-colors hover:border-zinc-500 hover:text-white"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={() => stepCorner(-1)}
                    disabled={corners.length === 0}
                    className="inline-flex min-h-[36px] items-center gap-1 whitespace-nowrap shrink-0 rounded-lg border border-[#242936] bg-[#121620] px-2.5 py-1 font-mono text-[11px] font-semibold text-zinc-200 transition-colors hover:border-zinc-500 hover:text-white disabled:opacity-40"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                    Prev
                  </button>
                  <button
                    type="button"
                    onClick={() => stepCorner(1)}
                    disabled={corners.length === 0}
                    className="inline-flex min-h-[36px] items-center gap-1 whitespace-nowrap shrink-0 rounded-lg border border-[#242936] bg-[#121620] px-2.5 py-1 font-mono text-[11px] font-semibold text-zinc-200 transition-colors hover:border-zinc-500 hover:text-white disabled:opacity-40"
                  >
                    Next
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="flex min-w-[160px] flex-1 items-center gap-2.5">
                  <label
                    htmlFor="track-scrubber"
                    className="whitespace-nowrap font-mono text-[10px] uppercase text-zinc-400"
                  >
                    Lap
                  </label>
                  <input
                    id="track-scrubber"
                    type="range"
                    min={0}
                    max={Math.max(0, points.length - 1)}
                    value={activeTrackIndex}
                    onChange={(e) => {
                      setIsPlaying(false);
                      setHoveredIndex(null);
                      setScrubIndex(Number(e.target.value));
                    }}
                    className="h-1.5 w-full cursor-pointer accent-[#e10600]"
                  />
                  <span className="w-10 text-right font-mono text-[11px] font-semibold text-zinc-300 tabular-nums">
                    {activePoint?.pct ?? 0}%
                  </span>
                </div>
              </div>
            </div>

            {/* Legend & Track Summary Strip */}
            <div className="flex flex-wrap items-center justify-between gap-3 px-1 font-mono text-[11px] text-zinc-400">
              {colorMode === "speed" && (
                <div className="flex flex-wrap items-center gap-3">
                  <span className="text-zinc-500">Speed Scale:</span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-3 rounded-sm bg-[#f43f5e]" />
                    &lt;95
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-3 rounded-sm bg-[#f97316]" />
                    95–145
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-3 rounded-sm bg-[#eab308]" />
                    145–200
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-3 rounded-sm bg-[#22c55e]" />
                    200–260
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-3 rounded-sm bg-[#06b6d4]" />
                    260+ km/h
                  </span>
                </div>
              )}

              {colorMode === "sectors" && (
                <div className="flex flex-wrap items-center gap-3">
                  <span className="text-zinc-500">Sectors:</span>
                  <span className="inline-flex items-center gap-1.5 text-[#ff4d45]">
                    <span className="h-2 w-3 rounded-sm bg-[#ff4d45]" />
                    Sector 1
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-sky-400">
                    <span className="h-2 w-3 rounded-sm bg-[#38bdf8]" />
                    Sector 2
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-yellow-400">
                    <span className="h-2 w-3 rounded-sm bg-[#facc15]" />
                    Sector 3
                  </span>
                </div>
              )}

              {colorMode === "pedals" && (
                <div className="flex flex-wrap items-center gap-3">
                  <span className="text-zinc-500">Pedals:</span>
                  <span className="inline-flex items-center gap-1.5 text-emerald-400">
                    <span className="h-2 w-3 rounded-sm bg-[#22c55e]" />
                    Throttle
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-amber-400">
                    <span className="h-2 w-3 rounded-sm bg-[#f59e0b]" />
                    Lift / Coast
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-[#ff4d45]">
                    <span className="h-2 w-3 rounded-sm bg-[#e10600]" />
                    Braking
                  </span>
                </div>
              )}

              {colorMode === "gear" && (
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="text-zinc-500">Gears:</span>
                  {[1, 2, 3, 4, 5, 6, 7, 8].map((g) => (
                    <span key={g} className="inline-flex items-center gap-1">
                      <span
                        className="h-2 w-2.5 rounded-sm"
                        style={{ backgroundColor: getGearColor(g) }}
                      />
                      G{g}
                    </span>
                  ))}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2.5 text-zinc-400">
                {slowestCorner && (
                  <span>
                    Slowest {slowestCorner.label}: {slowestCorner.apexSpeed} km/h
                  </span>
                )}
                {fastestCorner && (
                  <>
                    <span className="text-zinc-600" aria-hidden="true">·</span>
                    <span>
                      Fastest {fastestCorner.label}: {fastestCorner.apexSpeed} km/h
                    </span>
                  </>
                )}
                {heaviestBrake && (
                  <>
                    <span className="text-zinc-600" aria-hidden="true">·</span>
                    <span>
                      Max Decel {heaviestBrake.cornerLabel ?? heaviestBrake.id}: -
                      {heaviestBrake.speedDelta} km/h
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Right Inspector Column: Selected Corner + Tabular Lists */}
          <div className="space-y-3">
            {activeCorner ? (
              <div className="rounded-xl border border-[#1f2430] bg-[#090b0f] p-4">
                <div className="flex items-baseline justify-between gap-2 border-b border-[#191e29] pb-3">
                  <div>
                    <div className="font-mono text-[11px] text-zinc-400">
                      Turn {activeCorner.turnNumber} ·{" "}
                      <span className={getCornerClassAccent(activeCorner.cornerClass).text}>
                        {activeCorner.cornerClass} Corner
                      </span>
                    </div>
                    <div className="mt-1 flex items-baseline gap-2 font-mono tabular-nums">
                      <span className="text-3xl font-bold text-white">
                        {activeCorner.apexSpeed}
                      </span>
                      <span className="text-xs uppercase text-zinc-400">
                        km/h apex
                      </span>
                      {activeCornerCompare && compareDriverMeta && (
                        <span
                          className={`ml-1 text-xs font-semibold ${
                            activeCorner.apexSpeed - activeCornerCompare.speed >= 0
                              ? "text-emerald-400"
                              : "text-rose-400"
                          }`}
                        >
                          ({activeCorner.apexSpeed - activeCornerCompare.speed >= 0
                            ? "+"
                            : ""}
                          {activeCorner.apexSpeed - activeCornerCompare.speed} vs{" "}
                          {compareDriverMeta.acronym})
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="text-right font-mono text-[11px] text-zinc-400 tabular-nums">
                    <div>Track {activeCorner.pct}%</div>
                    <div>
                      {points[activeCorner.pointIndex]?.distMeters.toLocaleString()} m
                    </div>
                  </div>
                </div>

                <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2.5 font-mono text-xs tabular-nums">
                  <div>
                    <div className="text-[10px] uppercase text-zinc-500">
                      Entry → Exit Speed
                    </div>
                    <div className="mt-0.5 font-semibold text-zinc-100">
                      {activeCorner.entrySpeed} → {activeCorner.exitSpeed} km/h
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase text-zinc-500">
                      Minimum Gear
                    </div>
                    <div className="mt-0.5 font-semibold text-zinc-100">
                      Gear {activeCorner.minGear}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase text-zinc-500">
                      Braking Zone
                    </div>
                    <div className="mt-0.5 font-semibold text-zinc-100">
                      {activeBrakingZone
                        ? `${activeBrakingZone.id} · ${activeBrakingZone.distanceMeters} m (${activeBrakingZone.durationSec.toFixed(1)}s)`
                        : activeCorner.maxBrake > 0
                          ? `Trail brake (${activeCorner.maxBrake}%)`
                          : "No braking / Lift"}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase text-zinc-500">
                      Speed Scrubbed
                    </div>
                    <div className="mt-0.5 font-semibold text-rose-400">
                      {activeBrakingZone
                        ? `-${activeBrakingZone.speedDelta} km/h`
                        : `-${Math.max(0, activeCorner.entrySpeed - activeCorner.apexSpeed)} km/h`}
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-[#1f2430] bg-[#090b0f] p-4 text-xs text-zinc-400">
                No distinct corner apexes detected for this lap.
              </div>
            )}

            {/* Corner / Braking Zone Inspector Table */}
            <div className="overflow-hidden rounded-xl border border-[#1f2430] bg-[#090b0f]">
              <div className="flex items-center justify-between border-b border-[#191e29] px-3 py-2">
                <div className="flex items-center gap-1 rounded-lg bg-[#121620] p-0.5">
                  <button
                    type="button"
                    onClick={() => setInspectorTab("corners")}
                    className={`whitespace-nowrap shrink-0 rounded-md px-2.5 py-1 font-mono text-[11px] font-semibold transition-colors ${
                      inspectorTab === "corners"
                        ? "bg-[#e10600] text-white"
                        : "text-zinc-400 hover:text-white"
                    }`}
                  >
                    Corners ({corners.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setInspectorTab("braking")}
                    className={`whitespace-nowrap shrink-0 rounded-md px-2.5 py-1 font-mono text-[11px] font-semibold transition-colors ${
                      inspectorTab === "braking"
                        ? "bg-[#e10600] text-white"
                        : "text-zinc-400 hover:text-white"
                    }`}
                  >
                    Braking Zones ({brakingZones.length})
                  </button>
                </div>
              </div>

              <div className="max-h-[340px] overflow-y-auto">
                {inspectorTab === "corners" ? (
                  <table className="w-full border-collapse text-left font-mono text-xs tabular-nums">
                    <thead className="sticky top-0 bg-[#0d1017] text-[10px] uppercase text-zinc-400">
                      <tr className="border-b border-[#191e29]">
                        <th className="px-3 py-2">Turn</th>
                        <th className="px-2 py-2">Apex</th>
                        <th className="px-2 py-2">Entry/Exit</th>
                        <th className="px-2 py-2 text-center">Gear</th>
                        <th className="px-3 py-2 text-right">Brake</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#151a24]">
                      {corners.map((corner) => {
                        const isSelected = activeCorner?.id === corner.id;
                        const accent = getCornerClassAccent(corner.cornerClass);
                        return (
                          <tr
                            key={corner.id}
                            onClick={() => selectCorner(corner)}
                            className={`cursor-pointer transition-colors ${
                              isSelected
                                ? "bg-[#e10600]/15 text-white"
                                : "text-zinc-300 hover:bg-[#141822]"
                            }`}
                          >
                            <td className="px-3 py-2 font-bold">
                              <span>{corner.label}</span>
                              <span
                                className={`ml-1.5 text-[10px] font-normal ${accent.text}`}
                              >
                                {accent.label}
                              </span>
                            </td>
                            <td className="px-2 py-2 font-bold text-white">
                              {corner.apexSpeed}{" "}
                              <span className="text-[10px] font-normal text-zinc-500">
                                km/h
                              </span>
                            </td>
                            <td className="px-2 py-2 text-zinc-400">
                              {corner.entrySpeed}/{corner.exitSpeed}
                            </td>
                            <td className="px-2 py-2 text-center text-zinc-200">
                              G{corner.minGear}
                            </td>
                            <td className="px-3 py-2 text-right text-rose-400">
                              {corner.brakingZoneId ?? "—"}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                ) : brakingZones.length > 0 ? (
                  <table className="w-full border-collapse text-left font-mono text-xs tabular-nums">
                    <thead className="sticky top-0 bg-[#0d1017] text-[10px] uppercase text-zinc-400">
                      <tr className="border-b border-[#191e29]">
                        <th className="px-3 py-2">Zone</th>
                        <th className="px-2 py-2">Entry → Min</th>
                        <th className="px-2 py-2 text-right">Decel</th>
                        <th className="px-3 py-2 text-right">Dist / Time</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#151a24]">
                      {brakingZones.map((zone) => {
                        const isSelected = activeBrakingZone?.id === zone.id;
                        return (
                          <tr
                            key={zone.id}
                            onClick={() => selectBrakingZone(zone)}
                            className={`cursor-pointer transition-colors ${
                              isSelected
                                ? "bg-[#e10600]/15 text-white"
                                : "text-zinc-300 hover:bg-[#141822]"
                            }`}
                          >
                            <td className="px-3 py-2 font-bold text-white">
                              {zone.id}
                              {zone.cornerLabel && (
                                <span className="ml-1.5 text-[10px] font-normal text-zinc-400">
                                  ({zone.cornerLabel})
                                </span>
                              )}
                            </td>
                            <td className="px-2 py-2 text-zinc-300">
                              {zone.entrySpeed} → {zone.minSpeed}
                            </td>
                            <td className="px-2 py-2 text-right font-bold text-rose-400">
                              -{zone.speedDelta}
                            </td>
                            <td className="px-3 py-2 text-right text-zinc-400">
                              {zone.distanceMeters}m · {zone.durationSec.toFixed(1)}s
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                ) : (
                  <div className="px-4 py-6 text-center font-mono text-xs text-zinc-500">
                    No heavy braking zones detected on this lap.
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </motion.section>
  );
}
