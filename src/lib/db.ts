import { getSupabaseAdmin, AUDIO_BUCKET } from "./supabase";
import type {
  Session,
  Transcript,
  ClinicalNote,
  AudioFile,
  SessionWithRelations,
  CreateSessionPayload,
  SessionStatus,
} from "./types";

/**
 * Database helper functions wrapping Supabase queries.
 * All functions use the service-role client (server-side only).
 */

// ─── Sessions ────────────────────────────────────────────────────────────────

export async function createSession(payload: CreateSessionPayload): Promise<Session> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("sessions")
    .insert({
      gp_identifier: payload.gp_identifier,
      scenario_id: payload.scenario_id,
      condition: payload.condition,
      title: payload.title || `Session ${new Date().toLocaleString("en-GB")}`,
      status: "recording" as SessionStatus,
    })
    .select()
    .single();

  if (error) throw new Error(`Failed to create session: ${error.message}`);
  return data as Session;
}

export async function getSession(id: string): Promise<Session | null> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase.from("sessions").select("*").eq("id", id).single();
  if (error) return null;
  return data as Session;
}

export async function getSessionWithRelations(id: string): Promise<SessionWithRelations | null> {
  const supabase = getSupabaseAdmin();
  const { data: session, error } = await supabase.from("sessions").select("*").eq("id", id).single();
  if (error || !session) return null;

  const [transcriptRes, noteRes, audioRes] = await Promise.all([
    supabase.from("transcripts").select("*").eq("session_id", id).single(),
    supabase.from("clinical_notes").select("*").eq("session_id", id).single(),
    supabase.from("audio_files").select("*").eq("session_id", id).single(),
  ]);

  return {
    ...(session as Session),
    transcript: (transcriptRes.data as Transcript) || null,
    clinical_note: (noteRes.data as ClinicalNote) || null,
    audio_file: (audioRes.data as AudioFile) || null,
  };
}

export async function listSessions(): Promise<Session[]> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("sessions")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) throw new Error(`Failed to list sessions: ${error.message}`);
  return (data as Session[]) || [];
}

export async function updateSessionStatus(id: string, status: SessionStatus, durationSeconds?: number): Promise<void> {
  const supabase = getSupabaseAdmin();
  const update: Record<string, unknown> = { status };
  if (durationSeconds !== undefined) update.duration_seconds = durationSeconds;

  const { error } = await supabase.from("sessions").update(update).eq("id", id);
  if (error) throw new Error(`Failed to update session: ${error.message}`);
}

export async function deleteSession(id: string): Promise<void> {
  const supabase = getSupabaseAdmin();

  const { data: audioFile } = await supabase
    .from("audio_files")
    .select("storage_path")
    .eq("session_id", id)
    .single();

  if (audioFile?.storage_path) {
    await supabase.storage.from(AUDIO_BUCKET).remove([audioFile.storage_path]);
  }

  const { error } = await supabase.from("sessions").delete().eq("id", id);
  if (error) throw new Error(`Failed to delete session: ${error.message}`);
}

// ─── Transcripts ─────────────────────────────────────────────────────────────

export async function upsertTranscript(
  sessionId: string,
  rawText: string,
  diarisedSegments?: Array<{ speaker: string; text: string; start: number; end: number }>,
): Promise<Transcript> {
  const supabase = getSupabaseAdmin();

  const { data: existing } = await supabase
    .from("transcripts")
    .select("id")
    .eq("session_id", sessionId)
    .single();

  const payload = {
    session_id: sessionId,
    raw_text: rawText,
    ...(diarisedSegments && { diarised_segments: diarisedSegments }),
  };

  let result;
  if (existing) {
    result = await supabase.from("transcripts").update(payload).eq("id", existing.id).select().single();
  } else {
    result = await supabase.from("transcripts").insert(payload).select().single();
  }

  if (result.error) throw new Error(`Failed to upsert transcript: ${result.error.message}`);
  return result.data as Transcript;
}

// ─── Clinical Notes ──────────────────────────────────────────────────────────

export async function upsertClinicalNote(sessionId: string, content: string): Promise<ClinicalNote> {
  const supabase = getSupabaseAdmin();

  const { data: existing } = await supabase
    .from("clinical_notes")
    .select("id")
    .eq("session_id", sessionId)
    .single();

  const payload = { session_id: sessionId, content, template_type: "calgary-cambridge" };

  let result;
  if (existing) {
    result = await supabase.from("clinical_notes").update(payload).eq("id", existing.id).select().single();
  } else {
    result = await supabase.from("clinical_notes").insert(payload).select().single();
  }

  if (result.error) throw new Error(`Failed to upsert clinical note: ${result.error.message}`);
  return result.data as ClinicalNote;
}

// ─── Audio Files ─────────────────────────────────────────────────────────────

export async function saveAudioFile(
  sessionId: string,
  audioBlob: Blob,
  mimeType: string = "audio/webm",
): Promise<AudioFile> {
  const supabase = getSupabaseAdmin();
  const ext = mimeType.includes("wav") ? "wav" : "webm";
  const storagePath = `${sessionId}/recording.${ext}`;

  const { error: uploadError } = await supabase.storage
    .from(AUDIO_BUCKET)
    .upload(storagePath, audioBlob, { contentType: mimeType, upsert: true });

  if (uploadError) throw new Error(`Failed to upload audio: ${uploadError.message}`);

  const payload = {
    session_id: sessionId,
    storage_path: storagePath,
    file_size_bytes: audioBlob.size,
    mime_type: mimeType,
  };

  const { data: existing } = await supabase
    .from("audio_files")
    .select("id")
    .eq("session_id", sessionId)
    .single();

  let result;
  if (existing) {
    result = await supabase.from("audio_files").update(payload).eq("id", existing.id).select().single();
  } else {
    result = await supabase.from("audio_files").insert(payload).select().single();
  }

  if (result.error) throw new Error(`Failed to save audio metadata: ${result.error.message}`);
  return result.data as AudioFile;
}

export async function getAudioUrl(storagePath: string): Promise<string> {
  const supabase = getSupabaseAdmin();
  const { data } = await supabase.storage
    .from(AUDIO_BUCKET)
    .createSignedUrl(storagePath, 3600);

  if (!data?.signedUrl) throw new Error("Failed to generate audio URL");
  return data.signedUrl;
}

// ─── Export helpers ──────────────────────────────────────────────────────────

export async function getAllSessionsWithRelations(): Promise<SessionWithRelations[]> {
  const sessions = await listSessions();
  const results = await Promise.all(
    sessions.map((s) => getSessionWithRelations(s.id))
  );
  return results.filter((s): s is SessionWithRelations => s !== null);
}
