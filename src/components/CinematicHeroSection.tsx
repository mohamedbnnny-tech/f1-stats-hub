"use client";

import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Activity, ArrowRight, Calendar, Thermometer, Wind } from "lucide-react";
import { CinematicCircuitHero } from "@/components/CinematicCircuitHero";
import { SeasonSelector } from "@/components/SeasonSelector";
import { formatDateRange } from "@/lib/formatters";
import { CircuitMapTelemetryResponse } from "@/types/openf1";

interface NextGrandPrixInfo {
  name: string;
  officialName: string;
  circuit: string;
  countryCode: string;
  dateStart: string;
  isEstimate: boolean;
}

interface CinematicHeroSectionProps {
  year: number;
  serverNowMs: number;
  nextGrandPrix: NextGrandPrixInfo;
  latestMeeting: {
    meeting_name: string;
    meeting_official_name: string;
    circuit_short_name: string;
    country_name: string;
    circuit_image?: string | null;
    date_start: string;
    date_end: string;
  } | null;
  latestSessionKey: number | null;
  weather: {
    track_temperature: number;
    wind_speed: number;
  } | null;
  circuitMapPreview: CircuitMapTelemetryResponse | null;
  fastestLapAcronym?: string | null;
  fastestLapDuration?: number | null;
  fastestLapTeamColour?: string | null;
  sectorSplits?: {
    s1: number | null;
    s2: number | null;
    s3: number | null;
  } | null;
}

const WIND_TUNNEL_PATHS = [
  {
    d: "M -80 110 C 260 65, 580 175, 1480 85",
    stroke: "url(#wind-crimson)",
    width: 2.2,
    delay: 0,
    duration: 4.8,
  },
  {
    d: "M -60 185 C 320 140, 660 245, 1480 155",
    stroke: "url(#wind-silver)",
    width: 1.2,
    delay: 0.4,
    duration: 5.6,
  },
  {
    d: "M -100 280 C 310 315, 760 190, 1490 270",
    stroke: "url(#wind-crimson)",
    width: 1.8,
    delay: 0.9,
    duration: 4.4,
  },
  {
    d: "M -40 390 C 380 340, 820 450, 1480 365",
    stroke: "url(#wind-cyan)",
    width: 1.4,
    delay: 0.2,
    duration: 6.2,
  },
  {
    d: "M -120 495 C 290 545, 740 420, 1490 505",
    stroke: "url(#wind-silver)",
    width: 1.1,
    delay: 1.1,
    duration: 5.3,
  },
  {
    d: "M -60 580 C 360 535, 840 620, 1480 560",
    stroke: "url(#wind-crimson)",
    width: 1.9,
    delay: 0.6,
    duration: 4.9,
  },
];

function computeCountdownParts(targetIso: string, nowMs: number) {
  const targetMs = new Date(targetIso).getTime();
  const diff = Math.max(0, targetMs - nowMs);
  const totalSeconds = Math.floor(diff / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return { days, hours, minutes, seconds };
}

/**
 * Full-viewport luxury motorsport Hero stage inspired by F1 TV Pro & cockpit HUDs.
 * Features animated aerodynamic wind-tunnel SVG streamlines, bold condensed display
 * typography, live Grand Prix countdown timer, and 2.5D glowing circuit preview.
 */
export function CinematicHeroSection({
  year,
  serverNowMs,
  nextGrandPrix,
  latestMeeting,
  latestSessionKey,
  weather,
  circuitMapPreview,
  fastestLapAcronym,
  fastestLapDuration,
  fastestLapTeamColour,
  sectorSplits,
}: CinematicHeroSectionProps) {
  const [nowMs, setNowMs] = useState(serverNowMs);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const countdown = computeCountdownParts(nextGrandPrix.dateStart, nowMs);
  const telemetryHref = latestSessionKey
    ? `/telemetry?year=${year}&session=${latestSessionKey}`
    : `/telemetry?year=${year}`;

  const pad2 = (n: number) => String(n).padStart(2, "0");

  return (
    <section className="hud-glass relative flex min-h-[calc(100vh-6.25rem)] flex-col justify-between overflow-hidden rounded-3xl p-5 sm:p-8 lg:p-10">
      {/* Ambient Radial Crimson & Titanium Telemetry Glows */}
      <div
        className="pointer-events-none absolute -left-24 -top-24 h-96 w-96 rounded-full opacity-35 blur-3xl"
        style={{
          background:
            "radial-gradient(circle, rgba(225,6,0,0.45) 0%, transparent 70%)",
        }}
      />
      <div
        className="pointer-events-none absolute -bottom-24 right-10 h-96 w-96 rounded-full opacity-20 blur-3xl"
        style={{
          background:
            "radial-gradient(circle, rgba(56,189,248,0.35) 0%, transparent 70%)",
        }}
      />

      {/* Animated Aerodynamic Wind-Tunnel & Speed-Lines SVG Backdrop */}
      <svg
        viewBox="0 0 1400 660"
        preserveAspectRatio="none"
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full opacity-65"
      >
        <defs>
          <linearGradient id="wind-crimson" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#e10600" stopOpacity="0" />
            <stop offset="45%" stopColor="#e10600" stopOpacity="0.85" />
            <stop offset="100%" stopColor="#ff4d45" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="wind-silver" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0" />
            <stop offset="50%" stopColor="#e2e8f0" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="wind-cyan" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#06b6d4" stopOpacity="0" />
            <stop offset="50%" stopColor="#38bdf8" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#06b6d4" stopOpacity="0" />
          </linearGradient>
        </defs>

        {WIND_TUNNEL_PATHS.map((line, i) => (
          <g key={i}>
            <path
              d={line.d}
              fill="none"
              stroke={line.stroke}
              strokeWidth={line.width}
              strokeOpacity="0.22"
            />
            <motion.path
              d={line.d}
              fill="none"
              stroke={line.stroke}
              strokeWidth={line.width + 0.8}
              strokeDasharray="110 260"
              strokeLinecap="round"
              initial={{ strokeDashoffset: 370 }}
              animate={{ strokeDashoffset: -370 }}
              transition={{
                duration: line.duration,
                delay: line.delay,
                repeat: Infinity,
                ease: "linear",
              }}
            />
          </g>
        ))}
      </svg>

      {/* Top HUD Command Bar: Metadata + Season Switcher */}
      <div className="relative z-10 flex flex-col gap-4 border-b border-white/[0.08] pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-xs text-zinc-400">
          <span className="font-bold uppercase tracking-widest text-[#ff4d45]">
            {year} FIA Formula 1 World Championship
          </span>
          {latestMeeting && (
            <>
              <span className="text-zinc-700" aria-hidden="true">·</span>
              <span className="text-zinc-300">
                {formatDateRange(latestMeeting.date_start, latestMeeting.date_end)}
              </span>
            </>
          )}
          {weather && (
            <>
              <span className="text-zinc-700" aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 text-zinc-300 tabular-nums">
                <Thermometer className="h-3.5 w-3.5 text-[#e10600]" />
                TRK {weather.track_temperature.toFixed(1)}°C
              </span>
              <span className="text-zinc-700" aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 text-zinc-300 tabular-nums">
                <Wind className="h-3.5 w-3.5 text-sky-400" />
                {weather.wind_speed.toFixed(1)} m/s
              </span>
            </>
          )}
        </div>

        <Suspense fallback={null}>
          <SeasonSelector currentYear={year} />
        </Suspense>
      </div>

      {/* Main Split Hero Grid */}
      <div className="relative z-10 my-auto grid gap-8 py-6 lg:grid-cols-[1.2fr_1fr] lg:items-center">
        {/* Left: Condensed Motorsport Typography + Live GP Countdown + CTAs */}
        <motion.div
          initial={{ opacity: 0, y: 22 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
          className="space-y-7"
        >
          <div className="space-y-3">
            <div className="font-mono text-xs font-semibold uppercase tracking-[0.22em] text-zinc-400">
              Pit Wall Command &amp; Live Telemetry HUD
            </div>
            <h1
              className="text-5xl font-extrabold uppercase tracking-tight text-white sm:text-6xl lg:text-7xl"
              style={{
                fontFamily: "var(--font-display), sans-serif",
                lineHeight: 0.94,
                textWrap: "balance",
              }}
            >
              {latestMeeting?.meeting_name ?? `${year} Formula 1`}
              <span className="block bg-gradient-to-r from-[#ff4d45] via-[#e10600] to-zinc-200 bg-clip-text text-transparent">
                Telemetry Command
              </span>
            </h1>
            <p className="max-w-xl text-sm leading-relaxed text-zinc-400 sm:text-base">
              {latestMeeting
                ? `${latestMeeting.meeting_official_name} · ${latestMeeting.circuit_short_name}, ${latestMeeting.country_name}`
                : "High-frequency car telemetry, sector maps, DRS deployment, and championship standings powered by OpenF1."}
            </p>
          </div>

          {/* Live Grand Prix Countdown HUD Module */}
          <div className="hud-glass-crimson rounded-2xl p-4 sm:p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 font-mono text-[11px]">
              <span className="font-bold uppercase tracking-widest text-[#ff4d45]">
                Next Lights Out · {nextGrandPrix.name}
              </span>
              <span className="text-zinc-400">
                {nextGrandPrix.circuit}
                {nextGrandPrix.isEstimate ? " · Provisional" : ""}
              </span>
            </div>

            <div className="grid grid-cols-4 gap-2.5 sm:gap-3">
              {[
                { label: "DAYS", value: pad2(countdown.days) },
                { label: "HRS", value: pad2(countdown.hours) },
                { label: "MIN", value: pad2(countdown.minutes) },
                { label: "SEC", value: pad2(countdown.seconds) },
              ].map((unit) => (
                <div
                  key={unit.label}
                  className="rounded-xl border border-white/[0.08] bg-[#050507]/80 px-2.5 py-3 text-center"
                >
                  <div
                    className="font-mono text-2xl font-extrabold tracking-tight text-white tabular-nums sm:text-4xl"
                    style={{ textShadow: "0 0 18px rgba(225,6,0,0.35)" }}
                  >
                    {unit.value}
                  </div>
                  <div className="mt-1 font-mono text-[10px] font-semibold tracking-widest text-zinc-500">
                    {unit.label}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Primary Actions */}
          <div className="flex flex-wrap items-center gap-3">
            <Link
              href={telemetryHref}
              className="inline-flex min-h-[44px] items-center gap-2 whitespace-nowrap shrink-0 rounded-xl bg-[#e10600] px-6 py-3 text-sm font-bold uppercase tracking-wider text-white shadow-[0_0_28px_-4px_rgba(225,6,0,0.7)] transition-all hover:-translate-y-0.5 hover:bg-[#ff1b14]"
            >
              <Activity className="h-4 w-4" />
              Launch Telemetry HUD
              <ArrowRight className="h-4 w-4" />
            </Link>

            <Link
              href={`/schedule?year=${year}`}
              className="inline-flex min-h-[44px] items-center gap-2 whitespace-nowrap shrink-0 rounded-xl border border-white/15 bg-white/[0.04] px-5 py-3 text-sm font-semibold text-zinc-200 backdrop-blur-md transition-all hover:-translate-y-0.5 hover:border-white/30 hover:bg-white/[0.08] hover:text-white"
            >
              <Calendar className="h-4 w-4 text-[#ff4d45]" />
              {year} Race Calendar
            </Link>
          </div>
        </motion.div>

        {/* Right: Glowing Neon 2.5D Circuit Stage */}
        <motion.div
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.65, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
        >
          <CinematicCircuitHero
            circuitMap={circuitMapPreview}
            circuitImage={latestMeeting?.circuit_image}
            circuitName={latestMeeting?.circuit_short_name ?? "Circuit"}
            fastestLapAcronym={fastestLapAcronym}
            fastestLapDuration={fastestLapDuration}
            teamColour={fastestLapTeamColour}
            sectorSplits={sectorSplits}
            telemetryHref={telemetryHref}
          />
        </motion.div>
      </div>

      {/* Bottom HUD Baseline Accent */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.08] pt-4 font-mono text-[11px] text-zinc-500">
        <span>OPENF1 LIVE TELEMETRY STREAM · 3.7 HZ CAR CHANNELS</span>
        <span>SECTORS S1–S3 · DRS DEPLOYMENT · CORNER APEX MAP</span>
      </div>
    </section>
  );
}
