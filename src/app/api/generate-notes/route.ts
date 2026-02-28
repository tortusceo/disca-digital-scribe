import { NextRequest, NextResponse } from "next/server";
import { generateClinicalNotes } from "@/lib/replicate";
import { upsertClinicalNote, updateSessionStatus } from "@/lib/db";

/**
 * POST /api/generate-notes
 * Takes a transcript and generates Calgary-Cambridge clinical notes via Llama 3.
 */
export async function POST(request: NextRequest) {
  try {
    const { sessionId, transcript } = await request.json();

    if (!sessionId || !transcript) {
      return NextResponse.json(
        { error: "sessionId and transcript are required" },
        { status: 400 },
      );
    }

    await updateSessionStatus(sessionId, "generating_notes");

    const notes = await generateClinicalNotes(transcript);

    await upsertClinicalNote(sessionId, notes);
    await updateSessionStatus(sessionId, "completed");

    return NextResponse.json({ notes });
  } catch (error) {
    console.error("Note generation error:", error);
    return NextResponse.json(
      { error: "Note generation failed", detail: String(error) },
      { status: 500 },
    );
  }
}
