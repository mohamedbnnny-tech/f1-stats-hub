import { NextRequest, NextResponse } from "next/server";
import { getDriverLapCircuitMap } from "@/lib/openf1";

/**
 * GET /api/f1/circuit-map?sessionKey=9839&driverNumber=1&lapNumber=...&compareDriverNumber=...
 * Returns normalized circuit XY track coordinates aligned with speed, braking zones,
 * and detected corner apex telemetry for the selected driver lap.
 */
export async function GET(request: NextRequest) {
  try {
    const sessionKey = Number(request.nextUrl.searchParams.get("sessionKey"));
    const driverNumber = Number(request.nextUrl.searchParams.get("driverNumber"));
    const rawLap = request.nextUrl.searchParams.get("lapNumber");
    const rawCompare = request.nextUrl.searchParams.get("compareDriverNumber");

    const lapNumber = rawLap ? Number(rawLap) : undefined;
    const compareDriverNumber = rawCompare ? Number(rawCompare) : undefined;

    if (!Number.isInteger(sessionKey) || sessionKey <= 0) {
      return NextResponse.json({ error: "Invalid sessionKey." }, { status: 400 });
    }
    if (!Number.isInteger(driverNumber) || driverNumber <= 0) {
      return NextResponse.json({ error: "Invalid driverNumber." }, { status: 400 });
    }

    const circuitMap = await getDriverLapCircuitMap(
      sessionKey,
      driverNumber,
      lapNumber && Number.isInteger(lapNumber) && lapNumber > 0 ? lapNumber : undefined,
      compareDriverNumber &&
        Number.isInteger(compareDriverNumber) &&
        compareDriverNumber > 0
        ? compareDriverNumber
        : undefined
    );

    if (!circuitMap) {
      return NextResponse.json(
        { error: "Circuit location & telemetry data unavailable for this driver lap." },
        { status: 404 }
      );
    }

    return NextResponse.json(circuitMap, {
      headers: {
        "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
      },
    });
  } catch (error) {
    console.error("[API /api/f1/circuit-map]", error);
    return NextResponse.json(
      { error: "Unable to load circuit corner telemetry from OpenF1." },
      { status: 502 }
    );
  }
}
