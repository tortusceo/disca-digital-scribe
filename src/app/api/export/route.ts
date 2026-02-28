import { NextRequest, NextResponse } from "next/server";
import { getAllSessionsWithRelations, getSessionWithRelations } from "@/lib/db";
import { sessionsToCSV, sessionsToJSON } from "@/lib/export";

/**
 * GET /api/export?format=csv|json&sessionId=optional
 * Exports session data in the requested format.
 * If sessionId is provided, exports only that session; otherwise exports all.
 */
export async function GET(request: NextRequest) {
  try {
    const format = request.nextUrl.searchParams.get("format") || "json";
    const sessionId = request.nextUrl.searchParams.get("sessionId");

    let sessions;
    if (sessionId) {
      const session = await getSessionWithRelations(sessionId);
      if (!session) {
        return NextResponse.json({ error: "Session not found" }, { status: 404 });
      }
      sessions = [session];
    } else {
      sessions = await getAllSessionsWithRelations();
    }

    if (format === "csv") {
      const csv = sessionsToCSV(sessions);
      return new NextResponse(csv, {
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="disca-export-${new Date().toISOString().split("T")[0]}.csv"`,
        },
      });
    }

    const json = sessionsToJSON(sessions);
    return new NextResponse(json, {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="disca-export-${new Date().toISOString().split("T")[0]}.json"`,
      },
    });
  } catch (error) {
    console.error("Export error:", error);
    return NextResponse.json({ error: "Export failed" }, { status: 500 });
  }
}
