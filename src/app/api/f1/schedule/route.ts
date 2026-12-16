import { NextRequest, NextResponse } from "next/server";
import { getScheduleData, parseSeasonYear } from "@/lib/openf1";

/**
 * GET /api/f1/schedule?year=2026
 * Returns the full season race schedule and grouped sessions.
 */
export async function GET(request: NextRequest) {
  try {
    const year = parseSeasonYear(request.nextUrl.searchParams.get("year"));
    const data = await getScheduleData(year);
    return NextResponse.json(data, {
      headers: {
        "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
      },
    });
  } catch (error) {
    console.error("[API /api/f1/schedule]", error);
    return NextResponse.json(
      { error: "Unable to load schedule from OpenF1 API." },
      { status: 502 }
    );
  }
}
