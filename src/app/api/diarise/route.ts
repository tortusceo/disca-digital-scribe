import { NextRequest, NextResponse } from "next/server";
import { transcribeWithDiarisation } from "@/lib/replicate";
import { upsertTranscript, updateSessionStatus } from "@/lib/db";

/**
 * POST /api/diarise
 * After recording stops, receives the full audio as base64 data URI,
 * runs diarised transcription, and saves the result.
 */
export async function POST(request: NextRequest) {
  let sessionId: string | undefined;

  try {
    const body = await request.json();
    sessionId = body.sessionId;
    const { audioDataUri, numSpeakers } = body;

    if (!sessionId || !audioDataUri) {
      return NextResponse.json(
        { error: "sessionId and audioDataUri are required" },
        { status: 400 },
      );
    }

    await updateSessionStatus(sessionId, "transcribing");

    const result = await transcribeWithDiarisation(audioDataUri, numSpeakers || 2);

    await upsertTranscript(sessionId, result.text, result.segments);

    return NextResponse.json({
      text: result.text,
      segments: result.segments,
      language: result.language,
    });
  } catch (error) {
    console.error("Diarisation error:", error);
    if (sessionId) {
      await updateSessionStatus(sessionId, "error").catch(() => {});
    }
    return NextResponse.json(
      { error: "Diarisation failed", detail: String(error) },
      { status: 500 },
    );
  }
}
