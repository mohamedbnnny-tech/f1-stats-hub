/**
 * TypeScript interfaces matching the OpenF1 v1 REST API payloads
 * (https://openf1.org) and derived view models for F1 Stats Hub.
 */

export interface OpenF1Meeting {
  meeting_key: number;
  meeting_name: string;
  meeting_official_name: string;
  location: string;
  country_key: number;
  country_code: string;
  country_name: string;
  country_flag?: string | null;
  circuit_key: number;
  circuit_short_name: string;
  circuit_type?: string | null;
  circuit_image?: string | null;
  gmt_offset: string;
  date_start: string;
  date_end: string;
  year: number;
  is_cancelled?: boolean;
}

export interface OpenF1Session {
  session_key: number;
  meeting_key: number;
  session_type: string;
  session_name: string;
  date_start: string;
  date_end: string;
  circuit_key: number;
  circuit_short_name: string;
  country_key: number;
  country_code: string;
  country_name: string;
  location: string;
  gmt_offset: string;
  year: number;
  is_cancelled?: boolean;
}

export interface OpenF1Driver {
  meeting_key: number;
  session_key: number;
  driver_number: number;
  broadcast_name: string;
  full_name: string;
  name_acronym: string;
  team_name: string;
  team_colour: string | null;
  first_name: string;
  last_name: string;
  headshot_url: string | null;
  country_code: string | null;
}

export interface OpenF1DriverChampionship {
  meeting_key: number;
  session_key: number;
  driver_number: number;
  position_start: number;
  position_current: number;
  points_start: number;
  points_current: number;
}

export interface OpenF1TeamChampionship {
  meeting_key: number;
  session_key: number;
  team_name: string;
  position_start: number;
  position_current: number;
  points_start: number;
  points_current: number;
}

export interface OpenF1Lap {
  meeting_key: number;
  session_key: number;
  driver_number: number;
  lap_number: number;
  date_start: string | null;
  duration_sector_1: number | null;
  duration_sector_2: number | null;
  duration_sector_3: number | null;
  i1_speed: number | null;
  i2_speed: number | null;
  st_speed: number | null;
  is_pit_out_lap: boolean;
  lap_duration: number | null;
}

export interface OpenF1Stint {
  meeting_key: number;
  session_key: number;
  stint_number: number;
  driver_number: number;
  lap_start: number;
  lap_end: number | null;
  compound: string | null;
  tyre_age_at_start: number | null;
}

export interface OpenF1Weather {
  date: string;
  session_key: number;
  meeting_key: number;
  air_temperature: number;
  track_temperature: number;
  humidity: number;
  pressure: number;
  rainfall: number;
  wind_direction: number;
  wind_speed: number;
}

export interface OpenF1RaceControl {
  meeting_key: number;
  session_key: number;
  date: string;
  driver_number: number | null;
  lap_number: number | null;
  category: string;
  flag: string | null;
  scope: string | null;
  sector: number | null;
  message: string;
}

export interface OpenF1CarData {
  date: string;
  session_key: number;
  meeting_key: number;
  driver_number: number;
  speed: number;
  throttle: number;
  brake: number;
  drs: number | null;
  rpm: number;
  n_gear: number;
}

/* ---------- Derived View Models ---------- */

export interface DriverStandingRow {
  driverNumber: number;
  fullName: string;
  broadcastName: string;
  acronym: string;
  teamName: string;
  teamColour: string;
  headshotUrl: string | null;
  position: number;
  positionDelta: number;
  points: number;
  pointsGained: number;
}

export interface ConstructorStandingRow {
  teamName: string;
  teamColour: string;
  position: number;
  positionDelta: number;
  points: number;
  pointsGained: number;
  drivers: string[];
}

export interface DriverLapSummary {
  driverNumber: number;
  acronym: string;
  fullName: string;
  teamName: string;
  teamColour: string;
  headshotUrl: string | null;
  totalLaps: number;
  bestLap: number | null;
  bestLapNumber: number | null;
  bestLapDateStart: string | null;
  bestS1: number | null;
  bestS2: number | null;
  bestS3: number | null;
  peakSpeedTrap: number | null;
  peakI1Speed: number | null;
  peakI2Speed: number | null;
  avgSpeedTrap: number | null;
  compounds: string[];
  laps: {
    lapNumber: number;
    lapDuration: number | null;
    s1: number | null;
    s2: number | null;
    s3: number | null;
    stSpeed: number | null;
    i1Speed: number | null;
    i2Speed: number | null;
    isPitOutLap: boolean;
    dateStart: string | null;
    compound: string | null;
  }[];
}

export interface SessionTelemetryBundle {
  session: OpenF1Session | null;
  meeting: OpenF1Meeting | null;
  weather: OpenF1Weather | null;
  raceControl: OpenF1RaceControl[];
  overallBestLap: number | null;
  overallBestS1: number | null;
  overallBestS2: number | null;
  overallBestS3: number | null;
  topSpeedRecord: { speed: number; acronym: string; teamColour: string } | null;
  drivers: DriverLapSummary[];
  fetchedAt: string;
}

export interface CarTelemetryTraceResponse {
  sessionKey: number;
  driverNumber: number;
  lapNumber: number;
  lapDuration: number | null;
  samples: {
    index: number;
    pct: number;
    speed: number;
    throttle: number;
    brake: number;
    rpm: number;
    gear: number;
    drs: number | null;
  }[];
}

export interface OpenF1Location {
  date: string;
  session_key: number;
  meeting_key: number;
  driver_number: number;
  x: number;
  y: number;
  z: number;
}

export interface CircuitTrackPoint {
  index: number;
  pct: number;
  x: number;
  y: number;
  nx: number;
  ny: number;
  speed: number;
  throttle: number;
  brake: number;
  gear: number;
  rpm: number;
  drs: number | null;
  distMeters: number;
}

export interface CircuitBrakingZone {
  id: string;
  startIndex: number;
  endIndex: number;
  entrySpeed: number;
  minSpeed: number;
  speedDelta: number;
  peakBrake: number;
  durationSec: number;
  distanceMeters: number;
  entryPct: number;
  cornerLabel: string | null;
}

export interface CircuitCorner {
  id: string;
  turnNumber: number;
  label: string;
  pointIndex: number;
  pct: number;
  nx: number;
  ny: number;
  apexSpeed: number;
  entrySpeed: number;
  exitSpeed: number;
  minGear: number;
  maxBrake: number;
  brakingZoneId: string | null;
  cornerClass: "Slow" | "Medium" | "Fast";
}

export interface CircuitComparePoint {
  nx: number;
  ny: number;
  speed: number;
  throttle: number;
  brake: number;
  gear: number;
  pct: number;
}

export interface CircuitMapTelemetryResponse {
  sessionKey: number;
  driverNumber: number;
  compareDriverNumber: number | null;
  lapNumber: number;
  compareLapNumber: number | null;
  lapDuration: number | null;
  compareLapDuration: number | null;
  trackLengthMeters: number;
  points: CircuitTrackPoint[];
  comparePoints: CircuitComparePoint[] | null;
  brakingZones: CircuitBrakingZone[];
  corners: CircuitCorner[];
}

export interface DriverRadarAxis {
  key:
    | "fullThrottle"
    | "brakingDecel"
    | "slowApex"
    | "medApex"
    | "fastApex"
    | "topSpeed";
  label: string;
  shortLabel: string;
  unit: string;
  minBound: number;
  maxBound: number;
  driverAValue: number;
  driverBValue: number;
  driverANorm: number;
  driverBNorm: number;
  delta: number;
}

export interface DriverRadarSummary {
  driverNumber: number;
  lapNumber: number;
  lapDuration: number | null;
  fullThrottlePct: number;
  brakeTimePct: number;
  coastPct: number;
  avgBrakeDecel: number;
  maxBrakeDecel: number;
  slowApexAvg: number;
  medApexAvg: number;
  fastApexAvg: number;
  peakSpeed: number;
  avgSpeed: number;
  brakingZoneCount: number;
  cornerCount: number;
}

export interface DriverTelemetryRadarResponse {
  sessionKey: number;
  driverA: DriverRadarSummary;
  driverB: DriverRadarSummary;
  axes: DriverRadarAxis[];
}


