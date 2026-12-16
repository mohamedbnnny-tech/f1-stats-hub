# F1 Stats Hub

A modern, fast, and responsive Formula 1 statistics and live telemetry web application built with **Next.js (App Router)**, **TypeScript**, and **Tailwind CSS**, powered by the free [OpenF1 API](https://openf1.org).

## Features

- **Pit Wall Overview (`/`)**: Championship leaders (WDC & WCC), latest Grand Prix track conditions, peak speed trap records, season progress, and top-5 standings preview.
- **Championship Standings (`/standings`)**: Full Drivers and Constructors rankings across 2023–2026 seasons with position change deltas, points gained in the latest race, driver headshots, and team-colored gap bars.
- **Race Schedule (`/schedule`)**: Complete season Grand Prix calendar with circuit graphics, country flags, completion status badges, and expandable weekend timetables (FP1–FP3, Sprint, Qualifying, Race).
- **Live Telemetry & Speed Comparisons (`/telemetry`)**:
  - **Top Speed Comparisons**: Peak Speed Trap (`ST`), Intermediate 1 (`I1`), Intermediate 2 (`I2`), and Average Speed Trap rankings.
  - **Lap Time Evolution**: Multi-driver lap-by-lap SVG comparison chart with pit/safety-car outlier filtering and per-lap sector/tyre tooltips.
  - **High-Frequency Car Telemetry (`/v1/car_data`)**: 3.7 Hz speed, throttle, braking, RPM, and gear trace for any driver's fastest lap.
  - **Sector & Timing Classification**: Purple overall best sectors, personal bests, tyre stints, weather telemetry, and Race Control feed.
- **Rate-Limit-Safe OpenF1 Client**: Built-in request queue (`>= 380ms` spacing), inflight deduplication, and TTL caching so the app stays comfortably within OpenF1's free-tier limits.

## Getting Started

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## Deployment on Vercel

This project uses standard Next.js App Router features and includes `vercel.json` cache headers for `/api/f1/*`. Connect the repository in Vercel and deploy with zero extra environment variables required.
