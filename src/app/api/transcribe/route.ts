import { NextRequest, NextResponse } from "next/server";
import { transcribeChunk } from "@/lib/replicate";
import { upsertTranscript } from "@/lib/db";

/**
 * POST /api/transcribe
 * Receives an audio chunk as base64 data URI, transcribes it via Whisper,
 * and appends to the session's running transcript.
 */
export async function POST(request: NextRequest) {
  try {
    const { sessionId, audioDataUri, existingText } = await request.json();

    if (!sessionId || !audioDataUri) {
      return NextResponse.json(
        { error: "sessionId and audioDataUri are required" },
        { status: 400 },
      );
    }

    const result = await transcribeChunk(audioDataUri);
    const newText = result.text.trim();

    if (!newText) {
      return NextResponse.json({ text: existingText || "", chunkText: "" });
    }

    const fullText = existingText ? `${existingText} ${newText}` : newText;

    await upsertTranscript(sessionId, fullText);

    return NextResponse.json({
      text: fullText,
      chunkText: newText,
      language: result.language,
    });
  } catch (error) {
    console.error("Transcription error:", error);
    return NextResponse.json(
      { error: "Transcription failed", detail: String(error) },
      { status: 500 },
    );
  }
}
