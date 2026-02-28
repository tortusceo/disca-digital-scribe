-- DiSCa Digital Scribe - Initial Database Schema
-- Run this in the Supabase SQL editor to set up the database

-- Enable UUID generation
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Sessions table: tracks each consultation recording session
CREATE TABLE sessions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  title TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'recording'
    CHECK (status IN ('recording', 'transcribing', 'generating_notes', 'completed', 'error')),
  duration_seconds INTEGER,
  gp_identifier TEXT NOT NULL,
  scenario_id TEXT NOT NULL DEFAULT '',
  condition TEXT NOT NULL DEFAULT 'scribed'
    CHECK (condition IN ('scribed', 'non_scribed')),
  metadata JSONB DEFAULT '{}'::JSONB
);

-- Transcripts table: stores both raw and diarised transcription data
CREATE TABLE transcripts (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  session_id UUID NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  raw_text TEXT NOT NULL DEFAULT '',
  diarised_segments JSONB DEFAULT '[]'::JSONB,
  language TEXT DEFAULT 'en'
);

-- Clinical notes table: LLM-generated clinical notes
CREATE TABLE clinical_notes (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  session_id UUID NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  content TEXT NOT NULL DEFAULT '',
  template_type TEXT NOT NULL DEFAULT 'calgary-cambridge'
);

-- Audio files table: metadata for audio stored in Supabase Storage
CREATE TABLE audio_files (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  session_id UUID NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  storage_path TEXT NOT NULL,
  file_size_bytes INTEGER,
  duration_seconds INTEGER,
  mime_type TEXT NOT NULL DEFAULT 'audio/webm'
);

-- Indexes for common queries
CREATE INDEX idx_sessions_created_at ON sessions(created_at DESC);
CREATE INDEX idx_sessions_gp_identifier ON sessions(gp_identifier);
CREATE INDEX idx_sessions_status ON sessions(status);
CREATE INDEX idx_transcripts_session_id ON transcripts(session_id);
CREATE INDEX idx_clinical_notes_session_id ON clinical_notes(session_id);
CREATE INDEX idx_audio_files_session_id ON audio_files(session_id);

-- Auto-update updated_at on sessions
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER sessions_updated_at
  BEFORE UPDATE ON sessions
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- Storage bucket for audio recordings (run in Supabase dashboard or via API)
-- INSERT INTO storage.buckets (id, name, public) VALUES ('audio-recordings', 'audio-recordings', false);

-- Row Level Security: since this is a shared-credential app, we allow all
-- authenticated access. RLS is enabled but policies allow full access.
ALTER TABLE sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE transcripts ENABLE ROW LEVEL SECURITY;
ALTER TABLE clinical_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE audio_files ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow all access to sessions" ON sessions FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all access to transcripts" ON transcripts FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all access to clinical_notes" ON clinical_notes FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all access to audio_files" ON audio_files FOR ALL USING (true) WITH CHECK (true);
