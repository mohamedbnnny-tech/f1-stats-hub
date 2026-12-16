/**
 * Server-side OpenF1 API client (https://api.openf1.org/v1)
 *
 * Includes:
 * - Global rate-limit queue (>= 380ms spacing) to stay safely under OpenF1's
 *   free tier limit of 3 requests/second and 30 requests/minute.
 * - In-memory TTL cache + inflight request deduplication so concurrent UI
 *   requests share a single upstream call.
 * - Graceful fallbacks for seasons or sessions with missing Beta endpoints.
 */

import {
  CarTelemetryTraceResponse,
  CircuitBrakingZone,
  CircuitComparePoint,
  CircuitCorner,
  CircuitMapTelemetryResponse,
  CircuitTrackPoint,
  ConstructorStandingRow,
  DriverLapSummary,
  DriverRadarAxis,
  DriverRadarSummary,
  DriverStandingRow,
  DriverTelemetryRadarResponse,
  OpenF1CarData,
  OpenF1Driver,
  OpenF1DriverChampionship,
  OpenF1Lap,
  OpenF1Location,
  OpenF1Meeting,
  OpenF1RaceControl,
  OpenF1Session,
  OpenF1Stint,
  OpenF1TeamChampionship,
  OpenF1Weather,
  SessionTelemetryBundle,
} from "@/types/openf1";
import { normalizeTeamColour } from "./formatters";

const OPENF1_BASE = "https://api.openf1.org/v1";

export const SUPPORTED_SEASONS = [2026, 2025, 2024, 2023] as const;
export const DEFAULT_SEASON = 2026;

interface CacheEntry<T> {
  expiresAt: number;
  data: T;
}

// Persist caches across Next.js dev hot-reloads using globalThis
const globalForOpenF1 = globalThis as unknown as {
  __openf1Cache?: Map<string, CacheEntry<unknown>>;
  __openf1Inflight?: Map<string, Promise<unknown>>;
  __openf1Queue?: Promise<void>;
  __openf1LastFetchAt?: number;
};

const memoryCache = (globalForOpenF1.__openf1Cache ??= new Map());
const inflightRequests = (globalForOpenF1.__openf1Inflight ??= new Map());

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Serializes outbound OpenF1 API calls so consecutive requests are spaced
 * by at least 380ms (~2.6 req/s), preventing 429 rate-limit errors.
 */
function enqueueRateLimited<T>(task: () => Promise<T>): Promise<T> {
  const prev = globalForOpenF1.__openf1Queue ?? Promise.resolve();
  const next = prev.then(async () => {
    const now = Date.now();
    const last = globalForOpenF1.__openf1LastFetchAt ?? 0;
    const elapsed = now - last;
    if (elapsed < 380) {
      await sleep(380 - elapsed);
    }
    globalForOpenF1.__openf1LastFetchAt = Date.now();
    return task();
  });
  globalForOpenF1.__openf1Queue = next.then(
    () => undefined,
    () => undefined
  );
  return next;
}

/**
 * Core typed fetch helper against OpenF1 with caching, deduplication, and 429 retry.
 */
async function fetchOpenF1<T>(
  endpoint: string,
  params: Record<string, string | number | boolean | undefined> = {},
  ttlSeconds = 300
): Promise<T[]> {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") {
      search.set(key, String(value));
    }
  }

  const queryString = search.toString();
  const url = `${OPENF1_BASE}/${endpoint}${queryString ? `?${queryString}` : ""}`;

  const cached = memoryCache.get(url) as CacheEntry<T[]> | undefined;
  if (cached && cached.expiresAt > Date.now()) {
    return cached.data;
  }

  const existingInflight = inflightRequests.get(url) as Promise<T[]> | undefined;
  if (existingInflight) {
    return existingInflight;
  }

  const promise = enqueueRateLimited(async () => {
    let attempt = 0;
    while (attempt < 3) {
      attempt += 1;
      const response = await fetch(url, {
        headers: { Accept: "application/json" },
        next: { revalidate: ttlSeconds },
        signal: AbortSignal.timeout(14000),
      });

      if (response.status === 429 && attempt < 3) {
        await sleep(1100 * attempt);
        continue;
      }

      // OpenF1 returns 404 when a valid query simply has no rows (e.g. off-season or Beta gaps)
      if (response.status === 404) {
        memoryCache.set(url, { expiresAt: Date.now() + 60_000, data: [] });
        return [] as T[];
      }

      if (!response.ok) {
        throw new Error(`OpenF1 API error (${response.status}) for ${endpoint}`);
      }

      const json = (await response.json()) as unknown;
      const rows = Array.isArray(json) ? (json as T[]) : [];
      memoryCache.set(url, { expiresAt: Date.now() + ttlSeconds * 1000, data: rows });
      return rows;
    }

    throw new Error(`OpenF1 API rate limited for ${endpoint}`);
  }).finally(() => {
    inflightRequests.delete(url);
  });

  inflightRequests.set(url, promise);
  return promise;
}

/**
 * Fetches raw car_data with OpenF1 comparison operators (`date>=...&date<=...`),
 * which cannot be standard-encoded as `=` keys via URLSearchParams.
 */
async function fetchOpenF1RawQuery<T>(
  endpoint: string,
  rawQuery: string,
  ttlSeconds = 600
): Promise<T[]> {
  const url = `${OPENF1_BASE}/${endpoint}?${rawQuery}`;
  const cached = memoryCache.get(url) as CacheEntry<T[]> | undefined;
  if (cached && cached.expiresAt > Date.now()) {
    return cached.data;
  }

  const existingInflight = inflightRequests.get(url) as Promise<T[]> | undefined;
  if (existingInflight) {
    return existingInflight;
  }

  const promise = enqueueRateLimited(async () => {
    let attempt = 0;
    while (attempt < 3) {
      attempt += 1;
      const response = await fetch(url, {
        headers: { Accept: "application/json" },
        next: { revalidate: ttlSeconds },
        signal: AbortSignal.timeout(14000),
      });

      if (response.status === 429 && attempt < 3) {
        await sleep(1100 * attempt);
        continue;
      }

      if (response.status === 404) {
        memoryCache.set(url, { expiresAt: Date.now() + 60_000, data: [] });
        return [] as T[];
      }
      if (!response.ok) {
        throw new Error(`OpenF1 API error (${response.status}) for ${endpoint}`);
      }
      const json = (await response.json()) as unknown;
      const rows = Array.isArray(json) ? (json as T[]) : [];
      memoryCache.set(url, { expiresAt: Date.now() + ttlSeconds * 1000, data: rows });
      return rows;
    }

    throw new Error(`OpenF1 API rate limited for ${endpoint}`);
  }).finally(() => {
    inflightRequests.delete(url);
  });

  inflightRequests.set(url, promise);
  return promise;
}

/**
 * Parses a valid F1 season year from user input, defaulting to DEFAULT_SEASON.
 */
export function parseSeasonYear(input?: string | number | null): number {
  const parsed = Number(input);
  if (Number.isInteger(parsed) && parsed >= 2023 && parsed <= 2030) {
    return parsed;
  }
  return DEFAULT_SEASON;
}

/**
 * Returns all meetings (Grand Prix weekends & official testing) for a given year.
 */
export async function getSeasonMeetings(year: number): Promise<OpenF1Meeting[]> {
  const meetings = await fetchOpenF1<OpenF1Meeting>("meetings", { year }, 600);
  return [...meetings].sort(
    (a, b) => new Date(a.date_start).getTime() - new Date(b.date_start).getTime()
  );
}

/**
 * Returns sessions for a given season (optionally filtered by session_name) or meeting.
 */
export async function getSeasonSessions(
  year: number,
  sessionName?: string
): Promise<OpenF1Session[]> {
  const sessions = await fetchOpenF1<OpenF1Session>(
    "sessions",
    { year, session_name: sessionName },
    300
  );
  return [...sessions].sort(
    (a, b) => new Date(a.date_start).getTime() - new Date(b.date_start).getTime()
  );
}

export async function getMeetingSessions(meetingKey: number): Promise<OpenF1Session[]> {
  const sessions = await fetchOpenF1<OpenF1Session>(
    "sessions",
    { meeting_key: meetingKey },
    300
  );
  return [...sessions].sort(
    (a, b) => new Date(a.date_start).getTime() - new Date(b.date_start).getTime()
  );
}

/**
 * Finds the most recent non-cancelled Race session (or fallback session) that has started.
 */
export async function getLatestRaceSession(year: number): Promise<OpenF1Session | null> {
  const now = Date.now();
  const races = await getSeasonSessions(year, "Race");
  const validStarted = races.filter(
    (s) => !s.is_cancelled && new Date(s.date_start).getTime() <= now
  );
  if (validStarted.length > 0) {
    return validStarted[validStarted.length - 1];
  }

  // Fallback to any started session in that year (e.g., pre-season or qualifying)
  const allSessions = await getSeasonSessions(year);
  const startedAny = allSessions.filter(
    (s) => !s.is_cancelled && new Date(s.date_start).getTime() <= now
  );
  if (startedAny.length > 0) {
    return startedAny[startedAny.length - 1];
  }
  return allSessions[0] ?? null;
}

/**
 * Returns driver and constructor championship standings for a given season.
 */
export async function getStandingsData(year: number): Promise<{
  year: number;
  session: OpenF1Session | null;
  meeting: OpenF1Meeting | null;
  drivers: DriverStandingRow[];
  constructors: ConstructorStandingRow[];
  note: string | null;
}> {
  const [meetings, latestRace] = await Promise.all([
    getSeasonMeetings(year),
    getLatestRaceSession(year),
  ]);

  if (!latestRace) {
    return {
      year,
      session: null,
      meeting: null,
      drivers: [],
      constructors: [],
      note: `No completed race sessions found yet for the ${year} season.`,
    };
  }

  const meeting = meetings.find((m) => m.meeting_key === latestRace.meeting_key) ?? null;

  const [driverMetaList, driverChampList, teamChampList] = await Promise.all([
    fetchOpenF1<OpenF1Driver>("drivers", { session_key: latestRace.session_key }, 600),
    fetchOpenF1<OpenF1DriverChampionship>(
      "championship_drivers",
      { session_key: latestRace.session_key },
      300
    ),
    fetchOpenF1<OpenF1TeamChampionship>(
      "championship_teams",
      { session_key: latestRace.session_key },
      300
    ),
  ]);

  const driverMap = new Map<number, OpenF1Driver>();
  for (const d of driverMetaList) {
    driverMap.set(d.driver_number, d);
  }

  const drivers: DriverStandingRow[] = [...driverChampList]
    .sort((a, b) => a.position_current - b.position_current)
    .map((entry) => {
      const meta = driverMap.get(entry.driver_number);
      const teamName = meta?.team_name ?? "Formula 1 Team";
      return {
        driverNumber: entry.driver_number,
        fullName: meta?.full_name ?? `Driver #${entry.driver_number}`,
        broadcastName: meta?.broadcast_name ?? `#${entry.driver_number}`,
        acronym: meta?.name_acronym ?? String(entry.driver_number),
        teamName,
        teamColour: normalizeTeamColour(meta?.team_colour, teamName),
        headshotUrl: meta?.headshot_url ?? null,
        position: entry.position_current,
        positionDelta: entry.position_start - entry.position_current,
        points: entry.points_current,
        pointsGained: Math.max(0, entry.points_current - entry.points_start),
      };
    });

  // Group active drivers by team for constructor cards
  const driversByTeam = new Map<string, string[]>();
  const teamColourByTeam = new Map<string, string>();
  for (const d of driverMetaList) {
    const list = driversByTeam.get(d.team_name) ?? [];
    if (!list.includes(d.name_acronym)) {
      list.push(d.name_acronym);
    }
    driversByTeam.set(d.team_name, list);
    teamColourByTeam.set(d.team_name, normalizeTeamColour(d.team_colour, d.team_name));
  }

  const constructors: ConstructorStandingRow[] = [...teamChampList]
    .sort((a, b) => a.position_current - b.position_current)
    .map((entry) => ({
      teamName: entry.team_name,
      teamColour: teamColourByTeam.get(entry.team_name) ?? normalizeTeamColour(null, entry.team_name),
      position: entry.position_current,
      positionDelta: entry.position_start - entry.position_current,
      points: entry.points_current,
      pointsGained: Math.max(0, entry.points_current - entry.points_start),
      drivers: driversByTeam.get(entry.team_name) ?? [],
    }));

  const note =
    drivers.length === 0
      ? `OpenF1 championship standings data is unavailable for this ${year} session (OpenF1 championship endpoints cover recent seasons).`
      : null;

  return { year, session: latestRace, meeting, drivers, constructors, note };
}

/**
 * Fetches full schedule (meetings + all sessions grouped by meeting_key) for a season.
 */
export async function getScheduleData(year: number): Promise<{
  year: number;
  serverNowMs: number;
  meetings: (OpenF1Meeting & { sessions: OpenF1Session[] })[];
}> {
  const [meetings, sessions] = await Promise.all([
    getSeasonMeetings(year),
    getSeasonSessions(year),
  ]);

  const sessionsByMeeting = new Map<number, OpenF1Session[]>();
  for (const session of sessions) {
    const list = sessionsByMeeting.get(session.meeting_key) ?? [];
    list.push(session);
    sessionsByMeeting.set(session.meeting_key, list);
  }

  const combined = meetings.map((meeting) => ({
    ...meeting,
    sessions: (sessionsByMeeting.get(meeting.meeting_key) ?? []).sort(
      (a, b) => new Date(a.date_start).getTime() - new Date(b.date_start).getTime()
    ),
  }));

  return { year, serverNowMs: Date.now(), meetings: combined };
}

/**
 * Computes full session telemetry: driver lap summaries, sector bests,
 * speed trap comparisons, tyre stints, weather, and race control feed.
 */
export async function getSessionTelemetryData(
  sessionKey: number
): Promise<SessionTelemetryBundle> {
  const [sessionRows, drivers, laps, stints, weatherRows, raceControlRows] =
    await Promise.all([
      fetchOpenF1<OpenF1Session>("sessions", { session_key: sessionKey }, 600),
      fetchOpenF1<OpenF1Driver>("drivers", { session_key: sessionKey }, 600),
      fetchOpenF1<OpenF1Lap>("laps", { session_key: sessionKey }, 60),
      fetchOpenF1<OpenF1Stint>("stints", { session_key: sessionKey }, 120),
      fetchOpenF1<OpenF1Weather>("weather", { session_key: sessionKey }, 60),
      fetchOpenF1<OpenF1RaceControl>("race_control", { session_key: sessionKey }, 60),
    ]);

  const session = sessionRows[0] ?? null;
  let meeting: OpenF1Meeting | null = null;
  if (session) {
    const meetingRows = await fetchOpenF1<OpenF1Meeting>(
      "meetings",
      { meeting_key: session.meeting_key },
      600
    );
    meeting = meetingRows[0] ?? null;
  }

  // Index stints by driver_number for quick lap-to-compound lookup
  const stintsByDriver = new Map<number, OpenF1Stint[]>();
  for (const stint of stints) {
    const list = stintsByDriver.get(stint.driver_number) ?? [];
    list.push(stint);
    stintsByDriver.set(stint.driver_number, list);
  }

  // Group laps by driver_number
  const lapsByDriver = new Map<number, OpenF1Lap[]>();
  for (const lap of laps) {
    const list = lapsByDriver.get(lap.driver_number) ?? [];
    list.push(lap);
    lapsByDriver.set(lap.driver_number, list);
  }

  let overallBestLap: number | null = null;
  let overallBestS1: number | null = null;
  let overallBestS2: number | null = null;
  let overallBestS3: number | null = null;
  let topSpeedRecord: { speed: number; acronym: string; teamColour: string } | null = null;

  const driverSummaries: DriverLapSummary[] = drivers.map((driver) => {
    const driverLaps = (lapsByDriver.get(driver.driver_number) ?? []).sort(
      (a, b) => a.lap_number - b.lap_number
    );
    const driverStints = (stintsByDriver.get(driver.driver_number) ?? []).sort(
      (a, b) => a.stint_number - b.stint_number
    );
    const teamColour = normalizeTeamColour(driver.team_colour, driver.team_name);

    const resolveCompound = (lapNum: number): string | null => {
      const match = driverStints.find(
        (st) => lapNum >= st.lap_start && (st.lap_end === null || lapNum <= st.lap_end)
      );
      return match?.compound ?? null;
    };

    let bestLap: number | null = null;
    let bestLapNumber: number | null = null;
    let bestLapDateStart: string | null = null;
    let bestS1: number | null = null;
    let bestS2: number | null = null;
    let bestS3: number | null = null;
    let peakSpeedTrap: number | null = null;
    let peakI1Speed: number | null = null;
    let peakI2Speed: number | null = null;
    let stSpeedSum = 0;
    let stSpeedCount = 0;

    const formattedLaps = driverLaps.map((lap) => {
      if (lap.lap_duration && lap.lap_duration > 0) {
        if (bestLap === null || lap.lap_duration < bestLap) {
          bestLap = lap.lap_duration;
          bestLapNumber = lap.lap_number;
          bestLapDateStart = lap.date_start;
        }
        if (overallBestLap === null || lap.lap_duration < overallBestLap) {
          overallBestLap = lap.lap_duration;
        }
      }

      if (lap.duration_sector_1 && lap.duration_sector_1 > 0) {
        if (bestS1 === null || lap.duration_sector_1 < bestS1) bestS1 = lap.duration_sector_1;
        if (overallBestS1 === null || lap.duration_sector_1 < overallBestS1) {
          overallBestS1 = lap.duration_sector_1;
        }
      }

      if (lap.duration_sector_2 && lap.duration_sector_2 > 0) {
        if (bestS2 === null || lap.duration_sector_2 < bestS2) bestS2 = lap.duration_sector_2;
        if (overallBestS2 === null || lap.duration_sector_2 < overallBestS2) {
          overallBestS2 = lap.duration_sector_2;
        }
      }

      if (lap.duration_sector_3 && lap.duration_sector_3 > 0) {
        if (bestS3 === null || lap.duration_sector_3 < bestS3) bestS3 = lap.duration_sector_3;
        if (overallBestS3 === null || lap.duration_sector_3 < overallBestS3) {
          overallBestS3 = lap.duration_sector_3;
        }
      }

      if (lap.st_speed && lap.st_speed > 0) {
        stSpeedSum += lap.st_speed;
        stSpeedCount += 1;
        if (peakSpeedTrap === null || lap.st_speed > peakSpeedTrap) {
          peakSpeedTrap = lap.st_speed;
        }
        if (!topSpeedRecord || lap.st_speed > topSpeedRecord.speed) {
          topSpeedRecord = {
            speed: lap.st_speed,
            acronym: driver.name_acronym,
            teamColour,
          };
        }
      }

      if (lap.i1_speed && lap.i1_speed > 0) {
        if (peakI1Speed === null || lap.i1_speed > peakI1Speed) peakI1Speed = lap.i1_speed;
      }
      if (lap.i2_speed && lap.i2_speed > 0) {
        if (peakI2Speed === null || lap.i2_speed > peakI2Speed) peakI2Speed = lap.i2_speed;
      }

      return {
        lapNumber: lap.lap_number,
        lapDuration: lap.lap_duration,
        s1: lap.duration_sector_1,
        s2: lap.duration_sector_2,
        s3: lap.duration_sector_3,
        stSpeed: lap.st_speed,
        i1Speed: lap.i1_speed,
        i2Speed: lap.i2_speed,
        isPitOutLap: lap.is_pit_out_lap,
        dateStart: lap.date_start,
        compound: resolveCompound(lap.lap_number),
      };
    });

    const compounds: string[] = [];
    for (const st of driverStints) {
      if (st.compound && !compounds.includes(st.compound)) {
        compounds.push(st.compound);
      }
    }

    return {
      driverNumber: driver.driver_number,
      acronym: driver.name_acronym,
      fullName: driver.full_name,
      teamName: driver.team_name,
      teamColour,
      headshotUrl: driver.headshot_url,
      totalLaps: driverLaps.length,
      bestLap,
      bestLapNumber,
      bestLapDateStart,
      bestS1,
      bestS2,
      bestS3,
      peakSpeedTrap,
      peakI1Speed,
      peakI2Speed,
      avgSpeedTrap: stSpeedCount > 0 ? Math.round(stSpeedSum / stSpeedCount) : null,
      compounds,
      laps: formattedLaps,
    };
  });

  // Sort drivers by fastest lap time (drivers with no timed lap at the bottom)
  driverSummaries.sort((a, b) => {
    if (a.bestLap === null && b.bestLap === null) return b.totalLaps - a.totalLaps;
    if (a.bestLap === null) return 1;
    if (b.bestLap === null) return -1;
    return a.bestLap - b.bestLap;
  });

  const latestWeather = weatherRows.length > 0 ? weatherRows[weatherRows.length - 1] : null;
  const recentRaceControl = [...raceControlRows]
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    .slice(0, 18);

  return {
    session,
    meeting,
    weather: latestWeather,
    raceControl: recentRaceControl,
    overallBestLap,
    overallBestS1,
    overallBestS2,
    overallBestS3,
    topSpeedRecord,
    drivers: driverSummaries,
    fetchedAt: new Date().toISOString(),
  };
}

/**
 * Fetches high-frequency (~3.7 Hz) car telemetry (/v1/car_data) for a single
 * driver's fastest lap (or specified lap) and downsamples evenly for chart rendering.
 */
export async function getDriverLapCarTelemetry(
  sessionKey: number,
  driverNumber: number,
  requestedLapNumber?: number
): Promise<CarTelemetryTraceResponse | null> {
  const laps = await fetchOpenF1<OpenF1Lap>(
    "laps",
    { session_key: sessionKey, driver_number: driverNumber },
    300
  );

  const validLaps = laps.filter(
    (l) => l.date_start && l.lap_duration && l.lap_duration > 0
  );
  if (validLaps.length === 0) return null;

  let targetLap = requestedLapNumber
    ? validLaps.find((l) => l.lap_number === requestedLapNumber)
    : undefined;

  if (!targetLap) {
    targetLap = validLaps.reduce((fastest, curr) =>
      (curr.lap_duration ?? Infinity) < (fastest.lap_duration ?? Infinity)
        ? curr
        : fastest
    );
  }

  if (!targetLap.date_start || !targetLap.lap_duration) return null;

  const startMs = new Date(targetLap.date_start).getTime();
  const endMs = startMs + Math.ceil(targetLap.lap_duration * 1000) + 500;
  const startIso = new Date(startMs).toISOString();
  const endIso = new Date(endMs).toISOString();

  const rawQuery = `session_key=${sessionKey}&driver_number=${driverNumber}&date>=${startIso}&date<=${endIso}`;
  const carSamples = await fetchOpenF1RawQuery<OpenF1CarData>("car_data", rawQuery, 600);
  if (carSamples.length === 0) return null;

  // Downsample to <= 160 points for smooth responsive SVG rendering
  const maxPoints = 160;
  const step = Math.max(1, Math.floor(carSamples.length / maxPoints));
  const sampled = carSamples.filter((_, idx) => idx % step === 0);

  return {
    sessionKey,
    driverNumber,
    lapNumber: targetLap.lap_number,
    lapDuration: targetLap.lap_duration,
    samples: sampled.map((s, index) => ({
      index,
      pct: Math.round((index / Math.max(1, sampled.length - 1)) * 100),
      speed: s.speed ?? 0,
      throttle: s.throttle ?? 0,
      brake: s.brake ?? 0,
      rpm: s.rpm ?? 0,
      gear: s.n_gear ?? 0,
      drs: s.drs ?? null,
    })),
  };
}

/**
 * Assembles the Pit Wall Overview dashboard payload for a season.
 */
export async function getOverviewData(year: number) {
  const [standings, schedule] = await Promise.all([
    getStandingsData(year),
    getScheduleData(year),
  ]);

  const now = Date.now();
  const gpMeetings = schedule.meetings.filter(
    (m) => !m.meeting_name.toLowerCase().includes("testing") && !m.is_cancelled
  );
  const completedRounds = gpMeetings.filter(
    (m) => new Date(m.date_end).getTime() <= now
  ).length;

  let telemetryPreview: SessionTelemetryBundle | null = null;
  if (standings.session) {
    telemetryPreview = await getSessionTelemetryData(standings.session.session_key);
  }

  let circuitMapPreview: CircuitMapTelemetryResponse | null = null;
  if (standings.session && telemetryPreview) {
    const fastestDriver = telemetryPreview.drivers.find((d) => d.bestLap !== null);
    if (fastestDriver) {
      try {
        circuitMapPreview = await getDriverLapCircuitMap(
          standings.session.session_key,
          fastestDriver.driverNumber
        );
      } catch {
        circuitMapPreview = null;
      }
    }
  }

  // Resolve next upcoming Grand Prix for the live hero countdown timer
  let upcoming: OpenF1Meeting | undefined = gpMeetings.find(
    (m) => new Date(m.date_start).getTime() > now
  );
  if (!upcoming) {
    try {
      const nextYearMeetings = await getSeasonMeetings(year + 1);
      upcoming = nextYearMeetings.find(
        (m) =>
          !m.meeting_name.toLowerCase().includes("testing") &&
          !m.is_cancelled &&
          new Date(m.date_start).getTime() > now
      );
    } catch {
      upcoming = undefined;
    }
  }

  const upcomingRaceSession = upcoming
    ? (schedule.meetings
        .find((m) => m.meeting_key === upcoming.meeting_key)
        ?.sessions.find((s) => s.session_name === "Race") ?? null)
    : null;

  const nextGrandPrix = upcoming
    ? {
        name: upcoming.meeting_name,
        officialName: upcoming.meeting_official_name,
        circuit: `${upcoming.circuit_short_name} · ${upcoming.country_name}`,
        countryCode: upcoming.country_code,
        dateStart: upcomingRaceSession?.date_start ?? upcoming.date_start,
        isEstimate: false,
      }
    : {
        name: `${year + 1} Season Opener`,
        officialName: `${year + 1} FIA Formula 1 World Championship`,
        circuit: "Melbourne · Albert Park",
        countryCode: "AUS",
        dateStart: `${year + 1}-03-07T04:00:00Z`,
        isEstimate: true,
      };

  return {
    year,
    serverNowMs: now,
    standings,
    totalRounds: gpMeetings.length,
    completedRounds,
    meetings: gpMeetings,
    telemetryPreview,
    circuitMapPreview,
    nextGrandPrix,
  };
}

/**
 * Resolves a driver's target lap (requested or fastest valid timed lap) and fetches
 * aligned `/v1/location` + `/v1/car_data` samples for that lap.
 */
async function fetchAlignedDriverLapSamples(
  sessionKey: number,
  driverNumber: number,
  requestedLapNumber?: number
): Promise<{
  lap: OpenF1Lap;
  samples: {
    t: number;
    x: number;
    y: number;
    speed: number;
    throttle: number;
    brake: number;
    gear: number;
    rpm: number;
    drs: number | null;
  }[];
} | null> {
  const laps = await fetchOpenF1<OpenF1Lap>(
    "laps",
    { session_key: sessionKey, driver_number: driverNumber },
    300
  );

  const validLaps = laps.filter(
    (l) => l.date_start && l.lap_duration && l.lap_duration > 0
  );
  if (validLaps.length === 0) return null;

  let targetLap = requestedLapNumber
    ? validLaps.find((l) => l.lap_number === requestedLapNumber)
    : undefined;

  if (!targetLap) {
    targetLap = validLaps.reduce((fastest, curr) =>
      (curr.lap_duration ?? Infinity) < (fastest.lap_duration ?? Infinity)
        ? curr
        : fastest
    );
  }

  if (!targetLap.date_start || !targetLap.lap_duration) return null;

  const startMs = new Date(targetLap.date_start).getTime();
  const endMs = startMs + Math.ceil(targetLap.lap_duration * 1000) + 500;
  const startIso = new Date(startMs).toISOString();
  const endIso = new Date(endMs).toISOString();
  const rawQuery = `session_key=${sessionKey}&driver_number=${driverNumber}&date>=${startIso}&date<=${endIso}`;

  const [locationRows, carRows] = await Promise.all([
    fetchOpenF1RawQuery<OpenF1Location>("location", rawQuery, 600),
    fetchOpenF1RawQuery<OpenF1CarData>("car_data", rawQuery, 600),
  ]);

  if (locationRows.length < 12 || carRows.length < 12) return null;

  const sortedLoc = [...locationRows]
    .filter((l) => Number.isFinite(l.x) && Number.isFinite(l.y))
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

  // Filter rare (0,0) GPS/telemetry dropouts if the rest of the lap sits away from origin
  const xs = sortedLoc.map((l) => l.x).sort((a, b) => a - b);
  const ys = sortedLoc.map((l) => l.y).sort((a, b) => a - b);
  const medX = xs[Math.floor(xs.length / 2)] ?? 0;
  const medY = ys[Math.floor(ys.length / 2)] ?? 0;
  const cleanLoc = sortedLoc.filter(
    (l) => !(l.x === 0 && l.y === 0 && Math.hypot(medX, medY) > 500)
  );

  if (cleanLoc.length < 12) return null;

  const sortedCar = [...carRows]
    .map((c) => ({ ...c, t: new Date(c.date).getTime() }))
    .sort((a, b) => a.t - b.t);

  // Align car_data onto each location timestamp with linear interpolation for speed/throttle
  let carIdx = 0;
  const aligned = cleanLoc.map((loc) => {
    const t = new Date(loc.date).getTime();
    while (carIdx < sortedCar.length - 1 && sortedCar[carIdx + 1].t <= t) {
      carIdx += 1;
    }
    const c0 = sortedCar[carIdx];
    const c1 = sortedCar[Math.min(carIdx + 1, sortedCar.length - 1)];
    const span = c1.t - c0.t;
    const alpha = span > 0 ? Math.max(0, Math.min(1, (t - c0.t) / span)) : 0;
    const nearest = alpha >= 0.5 ? c1 : c0;

    return {
      t,
      x: loc.x,
      y: loc.y,
      speed: Math.round(c0.speed + (c1.speed - c0.speed) * alpha),
      throttle: Math.round(c0.throttle + (c1.throttle - c0.throttle) * alpha),
      brake: Math.max(c0.brake ?? 0, c1.brake ?? 0),
      gear: nearest.n_gear ?? 0,
      rpm: nearest.rpm ?? 0,
      drs: nearest.drs ?? null,
    };
  });

  return { lap: targetLap, samples: aligned };
}

/**
 * Computes an interactive circuit corner map with normalized XY track path,
 * braking zones, and corner apex speeds from OpenF1 `/v1/location` + `/v1/car_data`.
 */
export async function getDriverLapCircuitMap(
  sessionKey: number,
  driverNumber: number,
  requestedLapNumber?: number,
  compareDriverNumber?: number
): Promise<CircuitMapTelemetryResponse | null> {
  const primary = await fetchAlignedDriverLapSamples(
    sessionKey,
    driverNumber,
    requestedLapNumber
  );
  if (!primary) return null;

  const samples = primary.samples;
  const viewW = 800;
  const viewH = 480;
  const pad = 42;

  // Compute aspect-preserving bounding box (flipping Y so +Y North maps upward)
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const s of samples) {
    if (s.x < minX) minX = s.x;
    if (s.x > maxX) maxX = s.x;
    const fy = -s.y;
    if (fy < minY) minY = fy;
    if (fy > maxY) maxY = fy;
  }

  const spanX = Math.max(1, maxX - minX);
  const spanY = Math.max(1, maxY - minY);
  const scale = Math.min((viewW - pad * 2) / spanX, (viewH - pad * 2) / spanY);
  const offsetX = (viewW - spanX * scale) / 2;
  const offsetY = (viewH - spanY * scale) / 2;

  const toNormalized = (x: number, y: number) => ({
    nx: Number((offsetX + (x - minX) * scale).toFixed(2)),
    ny: Number((offsetY + (-y - minY) * scale).toFixed(2)),
  });

  // Cumulative track distance in meters (OpenF1 XY coordinates are in decimeters)
  let cumulativeDistMeters = 0;
  const points: CircuitTrackPoint[] = samples.map((s, index) => {
    if (index > 0) {
      const prev = samples[index - 1];
      cumulativeDistMeters += Math.hypot(s.x - prev.x, s.y - prev.y) / 10;
    }
    const { nx, ny } = toNormalized(s.x, s.y);
    return {
      index,
      pct: Math.round((index / Math.max(1, samples.length - 1)) * 100),
      x: s.x,
      y: s.y,
      nx,
      ny,
      speed: s.speed,
      throttle: s.throttle,
      brake: s.brake,
      gear: s.gear,
      rpm: s.rpm,
      drs: s.drs,
      distMeters: Math.round(cumulativeDistMeters),
    };
  });

  // 1. Detect Braking Zones (bridge 1-sample brake dips when speed continues falling)
  const isBraking = points.map((p) => p.brake >= 10);
  for (let i = 1; i < isBraking.length - 1; i++) {
    if (
      !isBraking[i] &&
      isBraking[i - 1] &&
      isBraking[i + 1] &&
      points[i + 1].speed <= points[i - 1].speed
    ) {
      isBraking[i] = true;
    }
  }

  const brakingZones: CircuitBrakingZone[] = [];
  let zoneStart = -1;
  for (let i = 0; i <= points.length; i++) {
    const active = i < points.length && isBraking[i];
    if (active && zoneStart === -1) {
      zoneStart = i;
    } else if (!active && zoneStart !== -1) {
      const zoneEnd = i - 1;
      const preStart = Math.max(0, zoneStart - 3);
      const postEnd = Math.min(points.length - 1, zoneEnd + 2);

      let entrySpeed = 0;
      for (let j = preStart; j <= zoneStart; j++) {
        entrySpeed = Math.max(entrySpeed, points[j].speed);
      }

      let minSpeed = Infinity;
      let peakBrake = 0;
      for (let j = zoneStart; j <= postEnd; j++) {
        if (points[j].speed < minSpeed) minSpeed = points[j].speed;
        if (j <= zoneEnd && points[j].brake > peakBrake) peakBrake = points[j].brake;
      }

      const speedDelta = Math.max(0, entrySpeed - minSpeed);
      if (speedDelta >= 12 || (peakBrake >= 50 && speedDelta >= 6)) {
        const startMs = samples[zoneStart].t;
        const endMs = samples[zoneEnd].t;
        const durationSec = Math.max(0.27, Number(((endMs - startMs) / 1000).toFixed(2)));
        const distanceMeters = Math.max(
          15,
          points[zoneEnd].distMeters - points[zoneStart].distMeters
        );

        brakingZones.push({
          id: `B${brakingZones.length + 1}`,
          startIndex: zoneStart,
          endIndex: zoneEnd,
          entrySpeed,
          minSpeed: Number.isFinite(minSpeed) ? minSpeed : entrySpeed,
          speedDelta,
          peakBrake,
          durationSec,
          distanceMeters,
          entryPct: points[zoneStart].pct,
          cornerLabel: null,
        });
      }
      zoneStart = -1;
    }
  }

  // 2. Detect Corner Apexes (local speed minima with meaningful deceleration prominence)
  interface RawApex {
    index: number;
    speed: number;
  }
  const rawApexes: RawApex[] = [];
  for (let i = 2; i < points.length - 2; i++) {
    const s = points[i].speed;
    if (s <= points[i - 1].speed && s <= points[i + 1].speed) {
      let peakBefore = s;
      let peakAfter = s;
      for (let j = Math.max(0, i - 10); j < i; j++) {
        peakBefore = Math.max(peakBefore, points[j].speed);
      }
      for (let j = i + 1; j <= Math.min(points.length - 1, i + 10); j++) {
        peakAfter = Math.max(peakAfter, points[j].speed);
      }

      const dropBefore = peakBefore - s;
      const riseAfter = peakAfter - s;
      const insideBrake = isBraking[i] || isBraking[i - 1] || isBraking[i - 2];

      if (
        (dropBefore >= 10 && riseAfter >= 6) ||
        (dropBefore >= 16 && riseAfter >= 3) ||
        (insideBrake && dropBefore >= 8)
      ) {
        const prev = rawApexes[rawApexes.length - 1];
        if (!prev || i - prev.index >= 4) {
          rawApexes.push({ index: i, speed: s });
        } else if (s < prev.speed) {
          rawApexes[rawApexes.length - 1] = { index: i, speed: s };
        }
      }
    }
  }

  const corners: CircuitCorner[] = rawApexes.map((apex, idx) => {
    const turnNumber = idx + 1;
    const label = `T${turnNumber}`;
    const p = points[apex.index];

    let entrySpeed = p.speed;
    for (let j = Math.max(0, apex.index - 8); j < apex.index; j++) {
      entrySpeed = Math.max(entrySpeed, points[j].speed);
    }

    let exitSpeed = p.speed;
    for (let j = apex.index + 1; j <= Math.min(points.length - 1, apex.index + 8); j++) {
      exitSpeed = Math.max(exitSpeed, points[j].speed);
    }

    let minGear = p.gear || 8;
    let maxBrake = p.brake;
    for (
      let j = Math.max(0, apex.index - 2);
      j <= Math.min(points.length - 1, apex.index + 2);
      j++
    ) {
      if (points[j].gear > 0 && points[j].gear < minGear) minGear = points[j].gear;
      if (points[j].brake > maxBrake) maxBrake = points[j].brake;
    }

    const linkedZone = brakingZones.find(
      (bz) =>
        apex.index >= bz.startIndex &&
        apex.index <= bz.endIndex + 6 &&
        bz.cornerLabel === null
    );
    if (linkedZone) {
      linkedZone.cornerLabel = label;
      if (linkedZone.peakBrake > maxBrake) {
        maxBrake = linkedZone.peakBrake;
      }
    }

    const cornerClass: CircuitCorner["cornerClass"] =
      p.speed < 115 ? "Slow" : p.speed <= 185 ? "Medium" : "Fast";

    return {
      id: `corner-${turnNumber}`,
      turnNumber,
      label,
      pointIndex: apex.index,
      pct: p.pct,
      nx: p.nx,
      ny: p.ny,
      apexSpeed: p.speed,
      entrySpeed,
      exitSpeed,
      minGear,
      maxBrake,
      brakingZoneId: linkedZone?.id ?? null,
      cornerClass,
    };
  });

  // 3. Optional comparison driver lap mapped into the exact same normalized coordinate box
  let comparePoints: CircuitComparePoint[] | null = null;
  let compareLapNumber: number | null = null;
  let compareLapDuration: number | null = null;

  if (compareDriverNumber && compareDriverNumber !== driverNumber) {
    const compare = await fetchAlignedDriverLapSamples(sessionKey, compareDriverNumber);
    if (compare) {
      compareLapNumber = compare.lap.lap_number;
      compareLapDuration = compare.lap.lap_duration;
      comparePoints = compare.samples.map((s, idx) => {
        const { nx, ny } = toNormalized(s.x, s.y);
        return {
          nx,
          ny,
          speed: s.speed,
          throttle: s.throttle,
          brake: s.brake,
          gear: s.gear,
          pct: Math.round((idx / Math.max(1, compare.samples.length - 1)) * 100),
        };
      });
    }
  }

  return {
    sessionKey,
    driverNumber,
    compareDriverNumber: comparePoints ? compareDriverNumber ?? null : null,
    lapNumber: primary.lap.lap_number,
    compareLapNumber,
    lapDuration: primary.lap.lap_duration,
    compareLapDuration,
    trackLengthMeters: Math.round(cumulativeDistMeters),
    points,
    comparePoints,
    brakingZones,
    corners,
  };
}

function summarizeDriverRadar(
  driverNumber: number,
  lapNumber: number,
  lapDuration: number | null,
  points: { speed: number; throttle: number; brake: number }[],
  brakingZones: { speedDelta: number }[],
  corners: { apexSpeed: number; cornerClass: "Slow" | "Medium" | "Fast" }[]
): DriverRadarSummary {
  const total = Math.max(1, points.length);
  const fullThrottleCount = points.filter((p) => p.throttle >= 95).length;
  const brakeCount = points.filter((p) => p.brake >= 10).length;
  const coastCount = points.filter((p) => p.throttle < 95 && p.brake < 10).length;

  const fullThrottlePct = Math.round((fullThrottleCount / total) * 100);
  const brakeTimePct = Math.round((brakeCount / total) * 100);
  const coastPct = Math.round((coastCount / total) * 100);

  const avgBrakeDecel =
    brakingZones.length > 0
      ? Math.round(
          brakingZones.reduce((sum, z) => sum + z.speedDelta, 0) /
            brakingZones.length
        )
      : 0;
  const maxBrakeDecel =
    brakingZones.length > 0
      ? Math.max(...brakingZones.map((z) => z.speedDelta))
      : 0;

  const sortedApexes = [...corners]
    .map((c) => c.apexSpeed)
    .sort((a, b) => a - b);

  const mean = (vals: number[]) =>
    vals.length > 0
      ? Math.round(vals.reduce((acc, v) => acc + v, 0) / vals.length)
      : 0;

  const slowList = corners
    .filter((c) => c.cornerClass === "Slow")
    .map((c) => c.apexSpeed);
  const medList = corners
    .filter((c) => c.cornerClass === "Medium")
    .map((c) => c.apexSpeed);
  const fastList = corners
    .filter((c) => c.cornerClass === "Fast")
    .map((c) => c.apexSpeed);

  const third = Math.max(1, Math.floor(sortedApexes.length / 3));
  const slowApexAvg =
    slowList.length > 0
      ? mean(slowList)
      : mean(sortedApexes.slice(0, third));
  const medApexAvg =
    medList.length > 0
      ? mean(medList)
      : mean(sortedApexes.slice(third, Math.max(third + 1, sortedApexes.length - third)));
  const fastApexAvg =
    fastList.length > 0
      ? mean(fastList)
      : mean(sortedApexes.slice(Math.max(0, sortedApexes.length - third)));

  const peakSpeed =
    points.length > 0 ? Math.max(...points.map((p) => p.speed)) : 0;
  const avgSpeed = mean(points.map((p) => p.speed));

  return {
    driverNumber,
    lapNumber,
    lapDuration,
    fullThrottlePct,
    brakeTimePct,
    coastPct,
    avgBrakeDecel,
    maxBrakeDecel,
    slowApexAvg,
    medApexAvg,
    fastApexAvg,
    peakSpeed,
    avgSpeed,
    brakingZoneCount: brakingZones.length,
    cornerCount: corners.length,
  };
}

/**
 * Computes a calibrated 6-axis telemetry radar comparison (throttle, braking decel,
 * slow/medium/fast corner apex speeds, and top speed) between two drivers.
 */
export async function getHeadToHeadDriverRadar(
  sessionKey: number,
  driverANumber: number,
  driverBNumber: number
): Promise<DriverTelemetryRadarResponse | null> {
  const [mapA, mapB] = await Promise.all([
    getDriverLapCircuitMap(sessionKey, driverANumber),
    getDriverLapCircuitMap(sessionKey, driverBNumber),
  ]);

  let summaryA: DriverRadarSummary | null = null;
  let summaryB: DriverRadarSummary | null = null;

  if (mapA) {
    summaryA = summarizeDriverRadar(
      driverANumber,
      mapA.lapNumber,
      mapA.lapDuration,
      mapA.points,
      mapA.brakingZones,
      mapA.corners
    );
  } else {
    const traceA = await getDriverLapCarTelemetry(sessionKey, driverANumber);
    if (traceA) {
      summaryA = summarizeDriverRadar(
        driverANumber,
        traceA.lapNumber,
        traceA.lapDuration,
        traceA.samples,
        [],
        []
      );
    }
  }

  if (mapB) {
    summaryB = summarizeDriverRadar(
      driverBNumber,
      mapB.lapNumber,
      mapB.lapDuration,
      mapB.points,
      mapB.brakingZones,
      mapB.corners
    );
  } else {
    const traceB = await getDriverLapCarTelemetry(sessionKey, driverBNumber);
    if (traceB) {
      summaryB = summarizeDriverRadar(
        driverBNumber,
        traceB.lapNumber,
        traceB.lapDuration,
        traceB.samples,
        [],
        []
      );
    }
  }

  if (!summaryA || !summaryB) return null;

  const buildAxis = (
    key: DriverRadarAxis["key"],
    label: string,
    shortLabel: string,
    unit: string,
    valA: number,
    valB: number,
    minFloor = 0
  ): DriverRadarAxis => {
    const low = Math.min(valA, valB);
    const high = Math.max(valA, valB);
    const spread = Math.max(6, Math.round(high * 0.14));
    const minBound = Math.max(minFloor, Math.floor(low - spread));
    const maxBound = Math.max(minBound + 10, Math.ceil(high + spread * 0.45));
    const span = maxBound - minBound;

    const toNorm = (v: number) =>
      Math.max(18, Math.min(98, Math.round(((v - minBound) / span) * 100)));

    return {
      key,
      label,
      shortLabel,
      unit,
      minBound,
      maxBound,
      driverAValue: valA,
      driverBValue: valB,
      driverANorm: toNorm(valA),
      driverBNorm: toNorm(valB),
      delta: valA - valB,
    };
  };

  const axes: DriverRadarAxis[] = [
    buildAxis(
      "fullThrottle",
      "Full Throttle",
      "THROTTLE",
      "%",
      summaryA.fullThrottlePct,
      summaryB.fullThrottlePct,
      0
    ),
    buildAxis(
      "brakingDecel",
      "Avg Brake Decel",
      "BRAKING",
      "km/h",
      summaryA.avgBrakeDecel,
      summaryB.avgBrakeDecel,
      0
    ),
    buildAxis(
      "slowApex",
      "Slow Corner Apex",
      "SLOW APEX",
      "km/h",
      summaryA.slowApexAvg,
      summaryB.slowApexAvg,
      30
    ),
    buildAxis(
      "medApex",
      "Medium Corner Apex",
      "MED APEX",
      "km/h",
      summaryA.medApexAvg,
      summaryB.medApexAvg,
      60
    ),
    buildAxis(
      "fastApex",
      "Fast Corner Apex",
      "FAST APEX",
      "km/h",
      summaryA.fastApexAvg,
      summaryB.fastApexAvg,
      100
    ),
    buildAxis(
      "topSpeed",
      "Peak Lap Speed",
      "TOP SPEED",
      "km/h",
      summaryA.peakSpeed,
      summaryB.peakSpeed,
      180
    ),
  ];

  return {
    sessionKey,
    driverA: summaryA,
    driverB: summaryB,
    axes,
  };
}


