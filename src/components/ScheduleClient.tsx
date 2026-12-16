"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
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
 * Interactive Race Calendar with Grand Prix filtering, status badges,
 * circuit graphics, and expandable weekend session timetables.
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
      .find((m) => !m.is_cancelled && new Date(m.date_end).getTime() <= serverNowMs);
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
      <div className="flex flex-wrap gap-1.5 rounded-xl border border-[#242936] bg-[#101217] p-1 w-fit">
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
            className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
              filter === tab.id
                ? "bg-[#e10600] text-white shadow-[0_0_12px_rgba(225,6,0,0.35)]"
                : "text-zinc-400 hover:bg-[#171a22] hover:text-white"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#242936] bg-[#101217]/80 p-10 text-center text-sm text-zinc-400">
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
              <article
                key={meeting.meeting_key}
                className={`overflow-hidden rounded-2xl border bg-[#101217]/95 transition ${
                  isExpanded
                    ? "border-[#e10600]/60 shadow-[0_0_24px_rgba(225,6,0,0.12)]"
                    : "border-[#242936] hover:border-zinc-600"
                }`}
              >
                <div className="p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <span className="rounded-md bg-[#1a1f2b] px-2 py-0.5 font-mono text-[11px] font-bold text-zinc-300">
                        R{String(idx + 1).padStart(2, "0")}
                      </span>
                      {meeting.country_flag && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={meeting.country_flag}
                          alt={meeting.country_name}
                          className="h-4 w-6 rounded-sm object-cover"
                        />
                      )}
                      <span className="font-mono text-xs text-zinc-400">
                        {meeting.country_name}
                      </span>
                    </div>

                    {meeting.is_cancelled ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase text-amber-300">
                        <Ban className="h-3 w-3" />
                        Cancelled
                      </span>
                    ) : isEnded ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase text-emerald-300">
                        <CheckCircle2 className="h-3 w-3" />
                        Completed
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full border border-[#e10600]/40 bg-[#e10600]/15 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase text-[#ff544d]">
                        <Clock className="h-3 w-3" />
                        Scheduled
                      </span>
                    )}
                  </div>

                  <div className="mt-4 flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <h2 className="truncate text-lg font-bold text-white">
                        {meeting.meeting_name}
                      </h2>
                      <div className="mt-1 flex items-center gap-1.5 text-xs text-zinc-400">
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
                        className="h-16 w-24 shrink-0 object-contain opacity-85"
                        loading="lazy"
                      />
                    )}
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-[#1c202c] pt-3">
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedKey((prev) =>
                          prev === meeting.meeting_key ? null : meeting.meeting_key
                        )
                      }
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-300 hover:text-white"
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
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#e10600]/15 px-3 py-1.5 font-mono text-xs font-semibold text-[#ff544d] transition hover:bg-[#e10600] hover:text-white"
                      >
                        <Activity className="h-3.5 w-3.5" />
                        Race Telemetry
                      </Link>
                    )}
                  </div>
                </div>

                {/* Expandable Weekend Session Timetable */}
                {isExpanded && (
                  <div className="border-t border-[#242936] bg-[#0a0c10] px-5 py-3.5">
                    <div className="space-y-2">
                      {meeting.sessions.map((session) => {
                        const sessionEnded =
                          new Date(session.date_start).getTime() <= serverNowMs;
                        return (
                          <div
                            key={session.session_key}
                            className="flex items-center justify-between gap-3 rounded-lg border border-[#1a1f2b] bg-[#101217] px-3 py-2 text-xs"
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
                                className="rounded-md border border-[#e10600]/40 bg-[#e10600]/10 px-2.5 py-1 font-mono text-[11px] font-semibold text-[#ff5c55] transition hover:bg-[#e10600] hover:text-white"
                              >
                                Telemetry →
                              </Link>
                            ) : (
                              <span className="font-mono text-[10px] uppercase text-zinc-500">
                                {session.is_cancelled ? "Cancelled" : "Pending"}
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
