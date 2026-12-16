/**
 * Pure formatting and color helpers for Formula 1 telemetry, lap times,
 * tyre compounds, and race calendar dates.
 */

export const SUPPORTED_SEASONS = [2026, 2025, 2024, 2023] as const;
export const DEFAULT_SEASON = 2026;

/**
 * Formats a lap duration in seconds into standard F1 timing format (M:SS.mmm).
 * Returns "—" when duration is null or invalid.
 */
export function formatLapTime(seconds: number | null | undefined): string {
  if (seconds === null || seconds === undefined || !Number.isFinite(seconds) || seconds <= 0) {
    return "—";
  }
  const mins = Math.floor(seconds / 60);
  const rem = seconds - mins * 60;
  const secStr = rem.toFixed(3).padStart(6, "0");
  return mins > 0 ? `${mins}:${secStr}` : secStr;
}

/**
 * Formats a sector duration in seconds (SS.mmm).
 */
export function formatSectorTime(seconds: number | null | undefined): string {
  if (seconds === null || seconds === undefined || !Number.isFinite(seconds) || seconds <= 0) {
    return "—";
  }
  return seconds.toFixed(3);
}

/**
 * Formats a positive time delta relative to the session benchmark (e.g. "+0.412s").
 */
export function formatDelta(deltaSeconds: number | null | undefined): string {
  if (deltaSeconds === null || deltaSeconds === undefined || !Number.isFinite(deltaSeconds)) {
    return "—";
  }
  if (Math.abs(deltaSeconds) < 0.0005) {
    return "LEADER";
  }
  return `+${deltaSeconds.toFixed(3)}s`;
}

/**
 * Normalizes an OpenF1 team hex colour (which omits '#') into a valid CSS hex string.
 */
export function normalizeTeamColour(rawColour: string | null | undefined, teamName?: string): string {
  if (rawColour && /^[0-9a-fA-F]{6}$/.test(rawColour.trim())) {
    return `#${rawColour.trim().toUpperCase()}`;
  }
  if (rawColour && /^#[0-9a-fA-F]{6}$/.test(rawColour.trim())) {
    return rawColour.trim().toUpperCase();
  }

  // Fallback constructor palette when OpenF1 omits team_colour
  const name = (teamName ?? "").toLowerCase();
  if (name.includes("ferrari")) return "#E80020";
  if (name.includes("mercedes")) return "#27F4D2";
  if (name.includes("mclaren")) return "#FF8000";
  if (name.includes("red bull")) return "#3671C6";
  if (name.includes("aston")) return "#229971";
  if (name.includes("alpine")) return "#0093CC";
  if (name.includes("williams")) return "#64C4FF";
  if (name.includes("haas")) return "#B6BABD";
  if (name.includes("sauber") || name.includes("audi")) return "#52E252";
  if (name.includes("racing bulls") || name.includes("rb")) return "#6692FF";
  if (name.includes("cadillac")) return "#C5A25D";
  return "#E10600";
}

/**
 * Returns visual styling tokens for Pirelli F1 tyre compounds.
 */
export function getCompoundStyle(compound: string | null | undefined): {
  label: string;
  short: string;
  color: string;
  bgClass: string;
  textClass: string;
  borderClass: string;
} {
  const key = (compound ?? "UNKNOWN").toUpperCase();
  switch (key) {
    case "SOFT":
      return {
        label: "SOFT",
        short: "S",
        color: "#FF2A1F",
        bgClass: "bg-red-500/15",
        textClass: "text-red-400",
        borderClass: "border-red-500/40",
      };
    case "MEDIUM":
      return {
        label: "MEDIUM",
        short: "M",
        color: "#F5C518",
        bgClass: "bg-amber-400/15",
        textClass: "text-amber-300",
        borderClass: "border-amber-400/40",
      };
    case "HARD":
      return {
        label: "HARD",
        short: "H",
        color: "#E5E7EB",
        bgClass: "bg-zinc-200/15",
        textClass: "text-zinc-200",
        borderClass: "border-zinc-300/40",
      };
    case "INTERMEDIATE":
      return {
        label: "INTER",
        short: "I",
        color: "#22C55E",
        bgClass: "bg-emerald-500/15",
        textClass: "text-emerald-400",
        borderClass: "border-emerald-500/40",
      };
    case "WET":
      return {
        label: "WET",
        short: "W",
        color: "#3B82F6",
        bgClass: "bg-blue-500/15",
        textClass: "text-blue-400",
        borderClass: "border-blue-500/40",
      };
    default:
      return {
        label: key,
        short: "?",
        color: "#9CA3AF",
        bgClass: "bg-zinc-700/30",
        textClass: "text-zinc-400",
        borderClass: "border-zinc-600/40",
      };
  }
}

/**
 * Formats an ISO date range for a Grand Prix weekend (e.g. "Dec 4 – Dec 6, 2026").
 */
export function formatDateRange(startIso: string, endIso: string): string {
  const start = new Date(startIso);
  const end = new Date(endIso);
  if (Number.isNaN(start.getTime())) return "TBD";

  const startFmt = new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(start);

  if (Number.isNaN(end.getTime())) return startFmt;

  const endFmt = new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(end);

  return `${startFmt} – ${endFmt}`;
}

/**
 * Formats a session timestamp in concise UTC format for race weekend timetables.
 */
export function formatSessionTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "TBD";
  return (
    new Intl.DateTimeFormat("en-US", {
      weekday: "short",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
      timeZone: "UTC",
    }).format(d) + " UTC"
  );
}
