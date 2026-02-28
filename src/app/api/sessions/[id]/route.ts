import { NextRequest, NextResponse } from "next/server";
import { getSessionWithRelations, updateSessionStatus, deleteSession, getAudioUrl } from "@/lib/db";

/** GET /api/sessions/[id] - Get session with all related data */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const session = await getSessionWithRelations(id);

    if (!session) {
      return NextResponse.json({ error: "Session not found" }, { status: 404 });
    }

    let audioUrl: string | null = null;
    if (session.audio_file?.storage_path) {
      try {
        audioUrl = await getAudioUrl(session.audio_file.storage_path);
      } catch {
        // audio URL generation failed, continue without it
      }
    }

    return NextResponse.json({ session, audioUrl });
  } catch (error) {
    console.error("Get session error:", error);
    return NextResponse.json({ error: "Failed to get session" }, { status: 500 });
  }
}

/** PATCH /api/sessions/[id] - Update session status */
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const { status, durationSeconds } = await request.json();
    await updateSessionStatus(id, status, durationSeconds);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Update session error:", error);
    return NextResponse.json({ error: "Failed to update session" }, { status: 500 });
  }
}

/** DELETE /api/sessions/[id] - Delete a session and its audio */
export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    await deleteSession(id);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Delete session error:", error);
    return NextResponse.json({ error: "Failed to delete session" }, { status: 500 });
  }
}
