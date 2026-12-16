import { NextRequest, NextResponse } from "next/server";
import { getHeadToHeadDriverRadar } from "@/lib/openf1";

/**
 * GET /api/f1/driver-radar?sessionKey=9839&driverA=1&driverB=4
 * Returns calibrated 6-axis telemetry radar comparison between two drivers.
 */
export async function GET(request: NextRequest) {
  try {
    const sessionKey = Number(request.nextUrl.searchParams.get("sessionKey"));
    const driverA = Number(request.nextUrl.searchParams.get("driverA"));
    const driverB = Number(request.nextUrl.searchParams.get("driverB"));

    if (!Number.isInteger(sessionKey) || sessionKey <= 0) {
      return NextResponse.json({ error: "Invalid sessionKey." }, { status: 400 });
    }
    if (!Number.isInteger(driverA) || driverA <= 0) {
      return NextResponse.json({ error: "Invalid driverA." }, { status: 400 });
    }
    if (!Number.isInteger(driverB) || driverB <= 0) {
      return NextResponse.json({ error: "Invalid driverB." }, { status: 400 });
    }

    const radar = await getHeadToHeadDriverRadar(sessionKey, driverA, driverB);
    if (!radar) {
      return NextResponse.json(
        { error: "Head-to-head telemetry unavailable for these drivers." },
        { status: 404 }
      );
    }

    return NextResponse.json(radar, {
      headers: {
        "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
      },
    });
  } catch (error) {
    console.error("[API /api/f1/driver-radar]", error);
    return NextResponse.json(
      { error: "Unable to compute driver telemetry radar from OpenF1." },
      { status: 502 }
    );
  }
}
