"use client";

import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { ArrowDown, ArrowUp, Minus, Search, Trophy, Users } from "lucide-react";
import { DriverAvatar } from "@/components/DriverAvatar";
import { ConstructorStandingRow, DriverStandingRow } from "@/types/openf1";

interface StandingsClientProps {
  year: number;
  drivers: DriverStandingRow[];
  constructors: ConstructorStandingRow[];
  note: string | null;
}

/**
 * Championship Standings experience featuring spotlight podium driver cards,
 * team-color glow accents, constructor telemetry bars, and live search filtering.
 */
export function StandingsClient({
  year,
  drivers,
  constructors,
  note,
}: StandingsClientProps) {
  const [tab, setTab] = useState<"drivers" | "constructors">("drivers");
  const [query, setQuery] = useState("");

  const filteredDrivers = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return drivers;
    return drivers.filter(
      (d) =>
        d.fullName.toLowerCase().includes(q) ||
        d.acronym.toLowerCase().includes(q) ||
        d.teamName.toLowerCase().includes(q) ||
        String(d.driverNumber) === q
    );
  }, [drivers, query]);

  const filteredConstructors = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return constructors;
    return constructors.filter(
      (c) =>
        c.teamName.toLowerCase().includes(q) ||
        c.drivers.some((d) => d.toLowerCase().includes(q))
    );
  }, [constructors, query]);

  const renderDelta = (delta: number) => {
    if (delta > 0) {
      return (
        <span className="inline-flex items-center gap-0.5 font-mono text-xs font-semibold text-emerald-400 tabular-nums">
          <ArrowUp className="h-3 w-3" />
          {delta}
        </span>
      );
    }
    if (delta < 0) {
      return (
        <span className="inline-flex items-center gap-0.5 font-mono text-xs font-semibold text-[#ff4d45] tabular-nums">
          <ArrowDown className="h-3 w-3" />
          {Math.abs(delta)}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center text-zinc-600">
        <Minus className="h-3 w-3" />
      </span>
    );
  };

  const leaderDriverPts = drivers[0]?.points || 1;
  const leaderTeamPts = constructors[0]?.points || 1;
  const showPodiumSpotlight = tab === "drivers" && !query.trim() && filteredDrivers.length >= 3;
  const podiumDrivers = showPodiumSpotlight ? filteredDrivers.slice(0, 3) : [];
  const remainingDrivers = showPodiumSpotlight
    ? filteredDrivers.slice(3)
    : filteredDrivers;

  return (
    <div className="space-y-6">
      {/* Frosted Controls Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="hud-glass inline-flex w-fit items-center gap-1 rounded-xl p-1">
          <button
            type="button"
            onClick={() => setTab("drivers")}
            className={`inline-flex min-h-[36px] items-center gap-2 whitespace-nowrap shrink-0 rounded-lg px-4 py-1.5 text-xs font-semibold transition-colors ${
              tab === "drivers"
                ? "bg-[#e10600] text-white shadow-[0_0_16px_-4px_rgba(225,6,0,0.7)]"
                : "text-zinc-400 hover:bg-white/[0.06] hover:text-white"
            }`}
          >
            <Trophy className="h-3.5 w-3.5" />
            Drivers ({drivers.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("constructors")}
            className={`inline-flex min-h-[36px] items-center gap-2 whitespace-nowrap shrink-0 rounded-lg px-4 py-1.5 text-xs font-semibold transition-colors ${
              tab === "constructors"
                ? "bg-[#e10600] text-white shadow-[0_0_16px_-4px_rgba(225,6,0,0.7)]"
                : "text-zinc-400 hover:bg-white/[0.06] hover:text-white"
            }`}
          >
            <Users className="h-3.5 w-3.5" />
            Constructors ({constructors.length})
          </button>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              tab === "drivers"
                ? "Filter driver, number, or team..."
                : "Filter constructor..."
            }
            className="hud-glass min-h-[40px] w-full rounded-xl py-2 pl-9 pr-3 text-sm text-white placeholder-zinc-500 focus:border-[#e10600] focus:outline-none"
          />
        </div>
      </div>

      {note && drivers.length === 0 ? (
        <div className="hud-glass rounded-2xl border-dashed p-10 text-center text-sm text-zinc-400">
          {note}
        </div>
      ) : tab === "drivers" ? (
        <div className="space-y-6">
          {/* Top 3 Championship Spotlight Podium Cards */}
          {podiumDrivers.length > 0 && (
            <div className="grid gap-4 md:grid-cols-3">
              {podiumDrivers.map((d, idx) => {
                const pct = Math.max(8, Math.round((d.points / leaderDriverPts) * 100));
                const gap = d.points - leaderDriverPts;

                return (
                  <motion.div
                    key={d.driverNumber}
                    initial={{ opacity: 0, y: 18 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                      duration: 0.45,
                      delay: idx * 0.06,
                      ease: [0.16, 1, 0.3, 1],
                    }}
                    whileHover={{ y: -3 }}
                    className="hud-glass relative overflow-hidden rounded-2xl p-5"
                  >
                    {/* Team-color ambient radial spotlight */}
                    <div
                      className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full opacity-25 blur-3xl"
                      style={{ backgroundColor: d.teamColour }}
                    />
                    <div
                      className="pointer-events-none absolute inset-x-0 top-0 h-0.5"
                      style={{ backgroundColor: d.teamColour }}
                    />

                    <div className="relative flex items-start justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <span
                          className="font-mono text-2xl font-extrabold tabular-nums"
                          style={{
                            color: d.position === 1 ? "#ff4d45" : "#ffffff",
                          }}
                        >
                          P{d.position}
                        </span>
                        {renderDelta(d.positionDelta)}
                      </div>

                      <div className="text-right font-mono tabular-nums">
                        <div className="text-2xl font-extrabold text-white">
                          {d.points}
                        </div>
                        <div className="text-[10px] uppercase tracking-wider text-zinc-400">
                          PTS ({year})
                        </div>
                      </div>
                    </div>

                    <div className="relative mt-4 flex items-center gap-3.5">
                      <DriverAvatar
                        src={d.headshotUrl}
                        acronym={d.acronym}
                        fullName={d.fullName}
                        teamColour={d.teamColour}
                        size="lg"
                      />
                      <div className="min-w-0">
                        <div className="truncate text-lg font-bold text-white">
                          {d.fullName}
                        </div>
                        <div className="font-mono text-xs text-zinc-400">
                          #{d.driverNumber} · {d.teamName}
                        </div>
                      </div>
                    </div>

                    <div className="relative mt-5 space-y-1.5">
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${pct}%`,
                            backgroundColor: d.teamColour,
                            boxShadow: `0 0 12px ${d.teamColour}`,
                          }}
                        />
                      </div>
                      <div className="flex items-center justify-between font-mono text-[11px] tabular-nums">
                        <span className="text-zinc-400">
                          {gap === 0 ? "Championship Leader" : `${gap} pts to P1`}
                        </span>
                        {d.pointsGained > 0 && (
                          <span className="font-semibold text-emerald-400">
                            +{d.pointsGained} last race
                          </span>
                        )}
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          )}

          {/* Driver Spotlight Cards Grid */}
          <div className="grid gap-3 md:grid-cols-2">
            {remainingDrivers.map((d, idx) => {
              const pct = Math.max(5, Math.round((d.points / leaderDriverPts) * 100));
              const gap = d.points - leaderDriverPts;

              return (
                <motion.div
                  key={d.driverNumber}
                  initial={{ opacity: 0, y: 12 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.05 }}
                  transition={{
                    duration: 0.35,
                    delay: Math.min(idx * 0.02, 0.2),
                    ease: [0.16, 1, 0.3, 1],
                  }}
                  whileHover={{ y: -2 }}
                  className="hud-glass relative overflow-hidden rounded-2xl p-4 transition-colors hover:border-white/20"
                >
                  <div
                    className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full opacity-18 blur-2xl"
                    style={{ backgroundColor: d.teamColour }}
                  />

                  <div className="relative flex items-center justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex w-11 shrink-0 flex-col items-center font-mono tabular-nums">
                        <span className="text-sm font-bold text-white">
                          P{String(d.position).padStart(2, "0")}
                        </span>
                        {renderDelta(d.positionDelta)}
                      </div>

                      <DriverAvatar
                        src={d.headshotUrl}
                        acronym={d.acronym}
                        fullName={d.fullName}
                        teamColour={d.teamColour}
                      />

                      <div className="min-w-0">
                        <div className="flex items-baseline gap-2">
                          <span className="truncate font-bold text-white">
                            {d.fullName}
                          </span>
                          <span className="font-mono text-xs text-zinc-500">
                            #{d.driverNumber}
                          </span>
                        </div>
                        <div className="truncate text-xs text-zinc-400">
                          {d.teamName}
                        </div>
                      </div>
                    </div>

                    <div className="shrink-0 text-right font-mono tabular-nums">
                      <div className="text-xl font-bold text-white">
                        {d.points}
                      </div>
                      <div className="text-[10px] text-zinc-400">
                        {d.pointsGained > 0 ? (
                          <span className="font-semibold text-emerald-400">
                            +{d.pointsGained}
                          </span>
                        ) : (
                          <span>{gap === 0 ? "P1" : `${gap} pts`}</span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="relative mt-3 h-1 w-full overflow-hidden rounded-full bg-white/[0.06]">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${pct}%`,
                        backgroundColor: d.teamColour,
                      }}
                    />
                  </div>
                </motion.div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filteredConstructors.map((team, idx) => {
            const pct = Math.max(
              6,
              Math.round((team.points / leaderTeamPts) * 100)
            );
            return (
              <motion.div
                key={team.teamName}
                initial={{ opacity: 0, y: 14 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.08 }}
                transition={{
                  duration: 0.38,
                  delay: Math.min(idx * 0.03, 0.2),
                  ease: [0.16, 1, 0.3, 1],
                }}
                whileHover={{ y: -2 }}
                className="hud-glass relative overflow-hidden rounded-2xl p-5"
              >
                <div
                  className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full opacity-20 blur-3xl"
                  style={{ backgroundColor: team.teamColour }}
                />

                <div className="relative flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2.5">
                      <span className="font-mono text-xs font-bold text-zinc-400">
                        P{team.position}
                      </span>
                      {renderDelta(team.positionDelta)}
                    </div>
                    <div className="mt-1.5 flex items-center gap-2.5">
                      <span
                        className="h-4 w-1.5 shrink-0 rounded-full"
                        style={{
                          backgroundColor: team.teamColour,
                          boxShadow: `0 0 10px ${team.teamColour}`,
                        }}
                      />
                      <h3 className="truncate text-lg font-bold text-white">
                        {team.teamName}
                      </h3>
                    </div>
                    <div className="mt-1.5 font-mono text-xs text-zinc-400">
                      {team.drivers.join(" · ")}
                    </div>
                  </div>

                  <div className="shrink-0 text-right font-mono tabular-nums">
                    <div className="text-2xl font-bold text-white">
                      {team.points}
                    </div>
                    <div className="text-[11px] text-zinc-400">
                      PTS ({year})
                    </div>
                    {team.pointsGained > 0 && (
                      <div className="mt-1 text-xs font-semibold text-emerald-400">
                        +{team.pointsGained} last race
                      </div>
                    )}
                  </div>
                </div>

                <div className="relative mt-4">
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${pct}%`,
                        backgroundColor: team.teamColour,
                        boxShadow: `0 0 12px ${team.teamColour}`,
                      }}
                    />
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}
    </div>
  );
}
