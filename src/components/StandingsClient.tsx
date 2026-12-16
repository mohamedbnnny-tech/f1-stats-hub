"use client";

import { useMemo, useState } from "react";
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
 * Interactive championship standings table with Drivers / Constructors switch,
 * search filtering, position delta indicators, and points gap bars.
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
        <span className="inline-flex items-center gap-0.5 font-mono text-xs font-semibold text-emerald-400">
          <ArrowUp className="h-3 w-3" />
          {delta}
        </span>
      );
    }
    if (delta < 0) {
      return (
        <span className="inline-flex items-center gap-0.5 font-mono text-xs font-semibold text-[#ff4d45]">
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

  return (
    <div className="space-y-5">
      {/* Controls bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex rounded-xl border border-[#242936] bg-[#101217] p-1">
          <button
            type="button"
            onClick={() => setTab("drivers")}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold uppercase tracking-wider transition ${
              tab === "drivers"
                ? "bg-[#e10600] text-white shadow-[0_0_16px_rgba(225,6,0,0.35)]"
                : "text-zinc-400 hover:text-white"
            }`}
          >
            <Trophy className="h-3.5 w-3.5" />
            Drivers ({drivers.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("constructors")}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold uppercase tracking-wider transition ${
              tab === "constructors"
                ? "bg-[#e10600] text-white shadow-[0_0_16px_rgba(225,6,0,0.35)]"
                : "text-zinc-400 hover:text-white"
            }`}
          >
            <Users className="h-3.5 w-3.5" />
            Constructors ({constructors.length})
          </button>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              tab === "drivers" ? "Filter driver or team..." : "Filter constructor..."
            }
            className="w-full rounded-xl border border-[#242936] bg-[#101217] py-2 pl-9 pr-3 text-sm text-white placeholder-zinc-500 focus:border-[#e10600] focus:outline-none"
          />
        </div>
      </div>

      {note && drivers.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#242936] bg-[#101217]/80 p-10 text-center text-sm text-zinc-400">
          {note}
        </div>
      ) : tab === "drivers" ? (
        <div className="overflow-hidden rounded-2xl border border-[#242936] bg-[#101217]/95 shadow-xl">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[#242936] bg-[#0b0d12] font-mono text-[11px] uppercase tracking-wider text-zinc-400">
                  <th className="px-4 py-3.5">Pos</th>
                  <th className="px-3 py-3.5">Move</th>
                  <th className="px-4 py-3.5">Driver</th>
                  <th className="hidden px-4 py-3.5 md:table-cell">Constructor</th>
                  <th className="hidden px-4 py-3.5 sm:table-cell">Gap to P1</th>
                  <th className="px-4 py-3.5 text-right">Last Race</th>
                  <th className="px-4 py-3.5 text-right">Points</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1b1f2a]">
                {filteredDrivers.map((d) => {
                  const pct = Math.max(5, Math.round((d.points / leaderDriverPts) * 100));
                  const gap = d.points - leaderDriverPts;

                  return (
                    <tr
                      key={d.driverNumber}
                      className="transition hover:bg-[#151923]"
                    >
                      <td className="px-4 py-3 font-mono font-bold text-white tabular-nums">
                        <span
                          className={`inline-flex h-7 w-7 items-center justify-center rounded-lg ${
                            d.position === 1
                              ? "bg-[#e10600] text-white"
                              : d.position <= 3
                              ? "bg-[#1d222e] text-white"
                              : "text-zinc-300"
                          }`}
                        >
                          {d.position}
                        </span>
                      </td>
                      <td className="px-3 py-3">{renderDelta(d.positionDelta)}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <DriverAvatar
                            src={d.headshotUrl}
                            acronym={d.acronym}
                            fullName={d.fullName}
                            teamColour={d.teamColour}
                          />
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-semibold text-white">
                                {d.fullName}
                              </span>
                              <span className="rounded bg-[#1a1f2b] px-1.5 py-0.5 font-mono text-[10px] font-bold text-zinc-300">
                                #{d.driverNumber}
                              </span>
                            </div>
                            <div className="text-xs text-zinc-400 md:hidden">
                              {d.teamName}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="hidden px-4 py-3 md:table-cell">
                        <div className="flex items-center gap-2">
                          <span
                            className="h-3.5 w-1 rounded-full"
                            style={{ backgroundColor: d.teamColour }}
                          />
                          <span className="text-zinc-300">{d.teamName}</span>
                        </div>
                      </td>
                      <td className="hidden w-48 px-4 py-3 sm:table-cell">
                        <div className="space-y-1">
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#1a1f2a]">
                            <div
                              className="h-full rounded-full"
                              style={{
                                width: `${pct}%`,
                                backgroundColor: d.teamColour,
                              }}
                            />
                          </div>
                          <div className="font-mono text-[10px] text-zinc-500 tabular-nums">
                            {gap === 0 ? "Championship Leader" : `${gap} pts`}
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs tabular-nums">
                        {d.pointsGained > 0 ? (
                          <span className="rounded bg-emerald-500/15 px-2 py-0.5 font-semibold text-emerald-400">
                            +{d.pointsGained}
                          </span>
                        ) : (
                          <span className="text-zinc-600">0</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-base font-bold text-white tabular-nums">
                        {d.points}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filteredConstructors.map((team) => {
            const pct = Math.max(6, Math.round((team.points / leaderTeamPts) * 100));
            return (
              <div
                key={team.teamName}
                className="relative overflow-hidden rounded-2xl border border-[#242936] bg-[#101217]/95 p-5 shadow-lg"
              >
                <div
                  className="absolute left-0 top-0 h-full w-1.5"
                  style={{ backgroundColor: team.teamColour }}
                />
                <div className="flex items-start justify-between gap-4 pl-2">
                  <div>
                    <div className="flex items-center gap-2.5">
                      <span className="font-mono text-xs font-bold uppercase text-zinc-400">
                        P{team.position}
                      </span>
                      {renderDelta(team.positionDelta)}
                    </div>
                    <h3 className="mt-1 text-xl font-bold text-white">
                      {team.teamName}
                    </h3>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {team.drivers.map((code) => (
                        <span
                          key={code}
                          className="rounded-md border border-[#242936] bg-[#0b0d12] px-2 py-0.5 font-mono text-xs font-semibold text-zinc-300"
                        >
                          {code}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="text-right">
                    <div className="font-mono text-2xl font-bold text-white tabular-nums">
                      {team.points}
                    </div>
                    <div className="font-mono text-[11px] uppercase text-zinc-400">
                      Points ({year})
                    </div>
                    {team.pointsGained > 0 && (
                      <div className="mt-1 font-mono text-xs font-semibold text-emerald-400">
                        +{team.pointsGained} last race
                      </div>
                    )}
                  </div>
                </div>

                <div className="mt-4 pl-2">
                  <div className="h-2 w-full overflow-hidden rounded-full bg-[#1a1f2a]">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${pct}%`,
                        backgroundColor: team.teamColour,
                      }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
