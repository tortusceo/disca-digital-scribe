import { NextRequest, NextResponse } from "next/server";
import { createSession, listSessions } from "@/lib/db";
import type { CreateSessionPayload } from "@/lib/types";

/** GET /api/sessions - List all sessions */
export async function GET() {
  try {
    const sessions = await listSessions();
    return NextResponse.json({ sessions });
  } catch (error) {
    console.error("List sessions error:", error);
    return NextResponse.json({ error: "Failed to list sessions" }, { status: 500 });
  }
}

/** POST /api/sessions - Create a new session */
export async function POST(request: NextRequest) {
  try {
    const body: CreateSessionPayload = await request.json();

    if (!body.gp_identifier) {
      return NextResponse.json({ error: "gp_identifier is required" }, { status: 400 });
    }

    const session = await createSession(body);
    return NextResponse.json({ session }, { status: 201 });
  } catch (error) {
    console.error("Create session error:", error);
    return NextResponse.json({ error: "Failed to create session" }, { status: 500 });
  }
}
