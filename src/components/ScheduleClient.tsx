"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  Activity,
  Ban,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  MapPin,
} from "lucide-react";
import { formatDateRange, formatSessionTime } from "@/lib/formatters";
import { OpenF1Meeting, OpenF1Session } from "@/types/openf1";

type ScheduleFilter = "gps" | "all" | "completed" | "upcoming";

interface ScheduleClientProps {
  year: number;
  meetings: (OpenF1Meeting & { sessions: OpenF1Session[] })[];
  serverNowMs: number;
}

/**
 * Interactive Race Calendar with Grand Prix filtering, frosted HUD cards,
 * circuit layouts, and expandable weekend session timetables.
 */
export function ScheduleClient({
  year,
  meetings,
  serverNowMs,
}: ScheduleClientProps) {
  const [filter, setFilter] = useState<ScheduleFilter>("gps");
  const [expandedKey, setExpandedKey] = useState<number | null>(() => {
    const latestCompleted = [...meetings]
      .reverse()
      .find(
        (m) => !m.is_cancelled && new Date(m.date_end).getTime() <= serverNowMs
      );
    return latestCompleted?.meeting_key ?? meetings[0]?.meeting_key ?? null;
  });

  const filtered = useMemo(() => {
    return meetings.filter((m) => {
      const isTesting = m.meeting_name.toLowerCase().includes("testing");
      const isEnded = new Date(m.date_end).getTime() <= serverNowMs;
      if (filter === "gps") return !isTesting;
      if (filter === "completed") return !isTesting && !m.is_cancelled && isEnded;
      if (filter === "upcoming") return !isTesting && (!isEnded || m.is_cancelled);
      return true;
    });
  }, [meetings, filter, serverNowMs]);

  return (
    <div className="space-y-5">
      {/* Filter tabs */}
      <div className="hud-glass flex w-fit flex-wrap gap-1 rounded-xl p-1">
        {(
          [
            { id: "gps", label: "Grands Prix" },
            { id: "completed", label: "Completed" },
            { id: "upcoming", label: "Upcoming / Cancelled" },
            { id: "all", label: "All (incl. Testing)" },
          ] as { id: ScheduleFilter; label: string }[]
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilter(tab.id)}
            className={`min-h-[36px] whitespace-nowrap shrink-0 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              filter === tab.id
                ? "bg-[#e10600] text-white shadow-[0_0_16px_-4px_rgba(225,6,0,0.7)]"
                : "text-zinc-400 hover:bg-white/[0.06] hover:text-white"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="hud-glass rounded-2xl border-dashed p-10 text-center text-sm text-zinc-400">
          No events match this filter for the {year} season.
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filtered.map((meeting, idx) => {
            const isEnded = new Date(meeting.date_end).getTime() <= serverNowMs;
            const isExpanded = expandedKey === meeting.meeting_key;
            const raceSession = meeting.sessions.find(
              (s) => s.session_name === "Race"
            );

            return (
              <motion.article
                key={meeting.meeting_key}
                initial={{ opacity: 0, y: 14 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.05 }}
                transition={{
                  duration: 0.35,
                  delay: Math.min(idx * 0.02, 0.2),
                  ease: [0.16, 1, 0.3, 1],
                }}
                className={`overflow-hidden rounded-2xl transition-colors ${
                  isExpanded ? "hud-glass-crimson" : "hud-glass hover:border-white/20"
                }`}
              >
                <div className="p-5">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2 font-mono text-xs text-zinc-400">
                      <span className="font-bold text-zinc-200">
                        R{String(idx + 1).padStart(2, "0")}
                      </span>
                      <span className="text-zinc-600" aria-hidden="true">·</span>
                      {meeting.country_flag && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={meeting.country_flag}
                          alt={meeting.country_name}
                          referrerPolicy="no-referrer"
                          className="h-3.5 w-5 rounded-xs object-cover"
                        />
                      )}
                      <span>{meeting.country_name}</span>
                    </div>

                    {meeting.is_cancelled ? (
                      <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold text-amber-400">
                        <Ban className="h-3.5 w-3.5" />
                        Cancelled
                      </span>
                    ) : isEnded ? (
                      <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold text-emerald-400">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Completed
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold text-[#ff4d45]">
                        <Clock className="h-3.5 w-3.5" />
                        Scheduled
                      </span>
                    )}
                  </div>

                  <div className="mt-4 flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <h2 className="truncate text-lg font-bold text-white">
                        {meeting.meeting_name}
                      </h2>
                      <div className="mt-1.5 flex items-center gap-1.5 text-xs text-zinc-400">
                        <MapPin className="h-3.5 w-3.5 shrink-0 text-[#e10600]" />
                        <span className="truncate">
                          {meeting.circuit_short_name} · {meeting.location}
                        </span>
                      </div>
                      <div className="mt-1 flex items-center gap-1.5 font-mono text-xs text-zinc-400">
                        <Calendar className="h-3.5 w-3.5 shrink-0 text-zinc-500" />
                        <span>
                          {formatDateRange(meeting.date_start, meeting.date_end)}
                        </span>
                      </div>
                    </div>

                    {meeting.circuit_image && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={meeting.circuit_image}
                        alt={meeting.circuit_short_name}
                        referrerPolicy="no-referrer"
                        className="h-16 w-24 shrink-0 object-contain opacity-85"
                        loading="lazy"
                      />
                    )}
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-white/[0.08] pt-3">
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedKey((prev) =>
                          prev === meeting.meeting_key ? null : meeting.meeting_key
                        )
                      }
                      className="inline-flex min-h-[36px] items-center gap-1.5 whitespace-nowrap text-xs font-semibold text-zinc-300 transition-colors hover:text-white"
                    >
                      {isExpanded ? (
                        <>
                          Hide Sessions <ChevronUp className="h-4 w-4" />
                        </>
                      ) : (
                        <>
                          View {meeting.sessions.length} Sessions{" "}
                          <ChevronDown className="h-4 w-4" />
                        </>
                      )}
                    </button>

                    {raceSession && !meeting.is_cancelled && isEnded && (
                      <Link
                        href={`/telemetry?year=${year}&session=${raceSession.session_key}`}
                        className="inline-flex min-h-[36px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#e10600]/40 bg-[#e10600]/10 px-3 py-1.5 font-mono text-xs font-semibold text-[#ff4d45] transition-colors hover:bg-[#e10600] hover:text-white"
                      >
                        <Activity className="h-3.5 w-3.5" />
                        Race Telemetry
                      </Link>
                    )}
                  </div>
                </div>

                {/* Expandable Weekend Session Timetable */}
                {isExpanded && (
                  <div className="border-t border-white/[0.08] bg-[#05060a]/90 px-5 py-2">
                    <div className="divide-y divide-white/[0.06]">
                      {meeting.sessions.map((session) => {
                        const sessionEnded =
                          new Date(session.date_start).getTime() <= serverNowMs;
                        return (
                          <div
                            key={session.session_key}
                            className="flex items-center justify-between gap-3 py-2.5 text-xs"
                          >
                            <div>
                              <div className="font-semibold text-white">
                                {session.session_name}
                              </div>
                              <div className="font-mono text-[11px] text-zinc-400">
                                {formatSessionTime(session.date_start)}
                              </div>
                            </div>

                            {sessionEnded && !session.is_cancelled ? (
                              <Link
                                href={`/telemetry?year=${year}&session=${session.session_key}`}
                                className="whitespace-nowrap font-mono text-xs font-semibold text-[#ff4d45] transition-colors hover:text-white"
                              >
                                Telemetry →
                              </Link>
                            ) : (
                              <span className="font-mono text-[11px] text-zinc-500">
                                {session.is_cancelled ? "Cancelled" : "Pending"}
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </motion.article>
            );
          })}
        </div>
      )}
    </div>
  );
}
