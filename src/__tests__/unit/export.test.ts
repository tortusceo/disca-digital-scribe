/**
 * @jest-environment node
 *
 * Unit tests for data export formatting (CSV and JSON).
 */

import { sessionsToCSV, sessionsToJSON } from "@/lib/export";
import type { SessionWithRelations } from "@/lib/types";

const mockSession: SessionWithRelations = {
  id: "test-id-123",
  created_at: "2026-02-28T10:00:00Z",
  updated_at: "2026-02-28T10:30:00Z",
  title: "Test Session",
  status: "completed",
  duration_seconds: 600,
  gp_identifier: "GP001",
  scenario_id: "S01",
  condition: "scribed",
  metadata: {},
  transcript: {
    id: "t-1",
    session_id: "test-id-123",
    created_at: "2026-02-28T10:30:00Z",
    raw_text: "Doctor: Hello, how are you?\nPatient: I've been having headaches.",
    diarised_segments: [
      { speaker: "SPEAKER_00", text: "Hello, how are you?", start: 0, end: 2.5 },
      { speaker: "SPEAKER_01", text: "I've been having headaches.", start: 3.0, end: 5.5 },
    ],
    language: "en",
  },
  clinical_note: {
    id: "cn-1",
    session_id: "test-id-123",
    created_at: "2026-02-28T10:31:00Z",
    content: "## Presenting Complaint\nHeadaches",
    template_type: "calgary-cambridge",
  },
  audio_file: {
    id: "af-1",
    session_id: "test-id-123",
    created_at: "2026-02-28T10:30:00Z",
    storage_path: "test-id-123/recording.webm",
    file_size_bytes: 1024000,
    duration_seconds: 600,
    mime_type: "audio/webm",
  },
};

describe("sessionsToCSV", () => {
  it("should produce valid CSV with correct header columns", () => {
    const csv = sessionsToCSV([mockSession]);
    const headerLine = csv.split("\n")[0];

    expect(headerLine).toContain("session_id");
    expect(headerLine).toContain("gp_identifier");
    expect(headerLine).toContain("raw_transcript");
    expect(headerLine).toContain("clinical_notes");
  });

  it("should include session data", () => {
    const csv = sessionsToCSV([mockSession]);

    expect(csv).toContain("test-id-123");
    expect(csv).toContain("GP001");
    expect(csv).toContain("S01");
    expect(csv).toContain("scribed");
  });

  it("should escape fields containing commas and newlines", () => {
    const csv = sessionsToCSV([mockSession]);
    expect(csv).toContain('"'); // transcript contains newlines, should be quoted
  });

  it("should handle sessions with no transcript or notes", () => {
    const emptySession: SessionWithRelations = {
      ...mockSession,
      transcript: null,
      clinical_note: null,
      audio_file: null,
    };

    const csv = sessionsToCSV([emptySession]);
    expect(csv).toContain("test-id-123");
    expect(csv).toContain("GP001");
  });
});

describe("sessionsToJSON", () => {
  it("should produce valid JSON", () => {
    const json = sessionsToJSON([mockSession]);
    const parsed = JSON.parse(json);

    expect(parsed.study).toContain("DiSCa");
    expect(parsed.total_sessions).toBe(1);
    expect(parsed.sessions).toHaveLength(1);
  });

  it("should include all session fields", () => {
    const json = sessionsToJSON([mockSession]);
    const parsed = JSON.parse(json);
    const session = parsed.sessions[0];

    expect(session.id).toBe("test-id-123");
    expect(session.gp_identifier).toBe("GP001");
    expect(session.transcript.raw_text).toContain("Hello");
    expect(session.clinical_note.content).toContain("Presenting Complaint");
    expect(session.audio.storage_path).toContain("recording.webm");
  });

  it("should handle null relations gracefully", () => {
    const emptySession: SessionWithRelations = {
      ...mockSession,
      transcript: null,
      clinical_note: null,
      audio_file: null,
    };

    const json = sessionsToJSON([emptySession]);
    const parsed = JSON.parse(json);
    const session = parsed.sessions[0];

    expect(session.transcript).toBeNull();
    expect(session.clinical_note).toBeNull();
    expect(session.audio).toBeNull();
  });
});
