import { NextRequest, NextResponse } from "next/server";
import { getDriverLapCarTelemetry } from "@/lib/openf1";

/**
 * GET /api/f1/car-data?sessionKey=11436&driverNumber=1&lapNumber=...
 * Returns high-frequency speed, throttle, brake, RPM, and gear telemetry for one lap.
 */
export async function GET(request: NextRequest) {
  try {
    const sessionKey = Number(request.nextUrl.searchParams.get("sessionKey"));
    const driverNumber = Number(request.nextUrl.searchParams.get("driverNumber"));
    const rawLap = request.nextUrl.searchParams.get("lapNumber");
    const lapNumber = rawLap ? Number(rawLap) : undefined;

    if (!Number.isInteger(sessionKey) || sessionKey <= 0) {
      return NextResponse.json({ error: "Invalid sessionKey." }, { status: 400 });
    }
    if (!Number.isInteger(driverNumber) || driverNumber <= 0) {
      return NextResponse.json({ error: "Invalid driverNumber." }, { status: 400 });
    }

    const trace = await getDriverLapCarTelemetry(
      sessionKey,
      driverNumber,
      lapNumber && Number.isInteger(lapNumber) ? lapNumber : undefined
    );

    if (!trace) {
      return NextResponse.json(
        { error: "No car telemetry samples available for this driver lap." },
        { status: 404 }
      );
    }

    return NextResponse.json(trace, {
      headers: {
        "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
      },
    });
  } catch (error) {
    console.error("[API /api/f1/car-data]", error);
    return NextResponse.json(
      { error: "Unable to load car telemetry trace from OpenF1." },
      { status: 502 }
    );
  }
}
