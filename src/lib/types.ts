/**
 * Core types for the DiSCa Digital Scribe application.
 * Maps to the Supabase database schema defined in supabase/migrations/001_initial_schema.sql.
 */

export type SessionStatus = "recording" | "transcribing" | "generating_notes" | "completed" | "error";
export type SessionCondition = "scribed" | "non_scribed";

export interface Session {
  id: string;
  created_at: string;
  updated_at: string;
  title: string;
  status: SessionStatus;
  duration_seconds: number | null;
  gp_identifier: string;
  scenario_id: string;
  condition: SessionCondition;
  metadata: Record<string, unknown>;
}

export interface DiarisedSegment {
  speaker: string;
  text: string;
  start: number;
  end: number;
}

export interface Transcript {
  id: string;
  session_id: string;
  created_at: string;
  raw_text: string;
  diarised_segments: DiarisedSegment[];
  language: string;
}

/** A single section of a Calgary-Cambridge clinical note */
export interface ClinicalNoteSection {
  heading: string;
  text: string;
}

export interface ClinicalNote {
  id: string;
  session_id: string;
  created_at: string;
  content: string;
  template_type: string;
}

export interface AudioFile {
  id: string;
  session_id: string;
  created_at: string;
  storage_path: string;
  file_size_bytes: number | null;
  duration_seconds: number | null;
  mime_type: string;
}

/** Full session data including related records, used for session detail view and export */
export interface SessionWithRelations extends Session {
  transcript: Transcript | null;
  clinical_note: ClinicalNote | null;
  audio_file: AudioFile | null;
}

/** Payload for creating a new session */
export interface CreateSessionPayload {
  gp_identifier: string;
  scenario_id: string;
  condition: SessionCondition;
  title?: string;
}
