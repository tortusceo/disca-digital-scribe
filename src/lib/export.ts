import type { SessionWithRelations } from "./types";

/** Escapes a CSV field value, wrapping in quotes if it contains commas, newlines, or quotes */
function csvEscape(value: string): string {
  if (value.includes(",") || value.includes("\n") || value.includes('"')) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

/** Converts sessions to CSV format for research data export */
export function sessionsToCSV(sessions: SessionWithRelations[]): string {
  const headers = [
    "session_id",
    "created_at",
    "gp_identifier",
    "scenario_id",
    "condition",
    "status",
    "duration_seconds",
    "raw_transcript",
    "diarised_segments",
    "clinical_notes",
    "template_type",
    "audio_storage_path",
  ];

  const rows = sessions.map((s) =>
    [
      s.id,
      s.created_at,
      s.gp_identifier,
      s.scenario_id,
      s.condition,
      s.status,
      String(s.duration_seconds || ""),
      csvEscape(s.transcript?.raw_text || ""),
      csvEscape(JSON.stringify(s.transcript?.diarised_segments || [])),
      csvEscape(s.clinical_note?.content || ""),
      s.clinical_note?.template_type || "",
      s.audio_file?.storage_path || "",
    ].join(","),
  );

  return [headers.join(","), ...rows].join("\n");
}

/** Converts sessions to a structured JSON export */
export function sessionsToJSON(sessions: SessionWithRelations[]): string {
  const exportData = {
    exported_at: new Date().toISOString(),
    study: "DiSCa - Impact of Digital Scribes on Clinical Reasoning and Cancer Detection",
    total_sessions: sessions.length,
    sessions: sessions.map((s) => ({
      id: s.id,
      created_at: s.created_at,
      gp_identifier: s.gp_identifier,
      scenario_id: s.scenario_id,
      condition: s.condition,
      status: s.status,
      duration_seconds: s.duration_seconds,
      transcript: s.transcript
        ? {
            raw_text: s.transcript.raw_text,
            diarised_segments: s.transcript.diarised_segments,
            language: s.transcript.language,
          }
        : null,
      clinical_note: s.clinical_note
        ? {
            content: s.clinical_note.content,
            template_type: s.clinical_note.template_type,
          }
        : null,
      audio: s.audio_file
        ? {
            storage_path: s.audio_file.storage_path,
            file_size_bytes: s.audio_file.file_size_bytes,
            duration_seconds: s.audio_file.duration_seconds,
            mime_type: s.audio_file.mime_type,
          }
        : null,
    })),
  };

  return JSON.stringify(exportData, null, 2);
}
