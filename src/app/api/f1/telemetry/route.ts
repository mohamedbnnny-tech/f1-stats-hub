import { NextRequest, NextResponse } from "next/server";
import { getSessionTelemetryData } from "@/lib/openf1";

/**
 * GET /api/f1/telemetry?sessionKey=11436
 * Returns aggregated lap times, sector bests, speed traps, weather, and race control feed.
 */
export async function GET(request: NextRequest) {
  try {
    const rawKey = request.nextUrl.searchParams.get("sessionKey");
    const sessionKey = Number(rawKey);
    if (!Number.isInteger(sessionKey) || sessionKey <= 0) {
      return NextResponse.json(
        { error: "A valid positive integer sessionKey is required." },
        { status: 400 }
      );
    }

    const bundle = await getSessionTelemetryData(sessionKey);
    return NextResponse.json(bundle, {
      headers: {
        "Cache-Control": "public, s-maxage=30, stale-while-revalidate=120",
      },
    });
  } catch (error) {
    console.error("[API /api/f1/telemetry]", error);
    return NextResponse.json(
      { error: "Unable to fetch session telemetry from OpenF1." },
      { status: 502 }
    );
  }
}
