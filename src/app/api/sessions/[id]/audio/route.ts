import { NextRequest, NextResponse } from "next/server";
import { saveAudioFile } from "@/lib/db";

/**
 * POST /api/sessions/[id]/audio
 * Uploads the complete recording audio blob to Supabase Storage.
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const formData = await request.formData();
    const file = formData.get("audio") as File | null;

    if (!file) {
      return NextResponse.json({ error: "No audio file provided" }, { status: 400 });
    }

    const blob = new Blob([await file.arrayBuffer()], { type: file.type });
    const audioFile = await saveAudioFile(id, blob, file.type);

    return NextResponse.json({ audioFile });
  } catch (error) {
    console.error("Audio upload error:", error);
    return NextResponse.json(
      { error: "Failed to upload audio", detail: String(error) },
      { status: 500 },
    );
  }
}
