import Replicate from "replicate";

/**
 * Replicate API client for speech-to-text and LLM inference.
 * Uses separate API tokens for S2T and LLM as configured in environment.
 */

function getS2TClient(): Replicate {
  const token = process.env.REPLICATE_API_TOKEN_S2T;
  if (!token) throw new Error("REPLICATE_API_TOKEN_S2T is not set");
  return new Replicate({ auth: token });
}

function getLLMClient(): Replicate {
  const token = process.env.REPLICATE_API_TOKEN_LLM;
  if (!token) throw new Error("REPLICATE_API_TOKEN_LLM is not set");
  return new Replicate({ auth: token });
}

export interface WhisperChunkResult {
  text: string;
  language?: string;
}

export interface DiarisedSegment {
  speaker: string;
  text: string;
  start: number;
  end: number;
}

export interface DiarisationResult {
  text: string;
  segments: DiarisedSegment[];
  language: string;
}

/**
 * Transcribe an audio chunk using Whisper Large-V3 (fast, no diarisation).
 * Used for real-time preview during recording.
 */
export async function transcribeChunk(audioDataUri: string): Promise<WhisperChunkResult> {
  const client = getS2TClient();

  const output = await client.run("openai/whisper:8099696689d249cf8b122d833c36ac3f75505c666a395ca40ef26f68e7d3d16e" as `${string}/${string}:${string}`, {
    input: {
      audio: audioDataUri,
      model: "large-v3",
      language: "en",
      translate: false,
      temperature: 0,
    },
  });

  const result = output as Record<string, unknown>;
  return {
    text: (result.transcription as string) || "",
    language: (result.detected_language as string) || "en",
  };
}

/**
 * Transcribe full audio with speaker diarisation using Whisper + Pyannote.
 * Used after recording completes for the accurate, speaker-labelled transcript.
 */
export async function transcribeWithDiarisation(audioDataUri: string, numSpeakers: number = 2): Promise<DiarisationResult> {
  const client = getS2TClient();

  const output = await client.run("thomasmol/whisper-diarization:1495a9cddc83b2203b0d8d3516e38b80fd1572ebc4bc5700ac1da56a9b3ed886" as `${string}/${string}:${string}`, {
    input: {
      file: audioDataUri,
      num_speakers: numSpeakers,
      language: "en",
      prompt: "Medical consultation between a doctor and a patient.",
    },
  });

  const result = output as Record<string, unknown>;
  const segments = ((result.segments as Array<Record<string, unknown>>) || []).map((seg) => ({
    speaker: (seg.speaker as string) || "Unknown",
    text: ((seg.text as string) || "").trim(),
    start: (seg.start as number) || 0,
    end: (seg.end as number) || 0,
  }));

  const fullText = segments.map((s) => `${s.speaker}: ${s.text}`).join("\n");

  return {
    text: fullText,
    segments,
    language: (result.language as string) || "en",
  };
}

import type { ClinicalNoteSection } from "./types";

const CALGARY_CAMBRIDGE_PROMPT = `Given the following clinical consultation transcript, generate structured clinical notes following the Calgary-Cambridge consultation model.

Return ONLY a JSON array where each element has "heading" and "text" fields. Omit any section where no relevant information was discussed. Use these headings:

- Presenting Complaint
- History of Presenting Complaint
- Patient's Ideas, Concerns and Expectations (ICE)
- Past Medical History
- Drug History and Allergies
- Social History
- Review of Systems
- Examination Findings
- Differential Diagnosis
- Management Plan
- Safety-netting and Follow-up

Example output format:
[{"heading":"Presenting Complaint","text":"Patient presents with..."},{"heading":"History of Presenting Complaint","text":"Onset was..."}]

Return ONLY the JSON array, no other text before or after it.

Transcript:
`;

/**
 * Attempts to extract and validate a JSON array of {heading, text} sections
 * from raw LLM output. Returns null if the output cannot be parsed into
 * valid sections -- this signals that the model needs to retry.
 */
export function tryParseClinicalNotesJSON(raw: string): ClinicalNoteSection[] | null {
  if (!raw || !raw.trim()) return null;

  let cleaned = raw.trim();

  const fenceMatch = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (fenceMatch) {
    cleaned = fenceMatch[1].trim();
  }

  const startIdx = cleaned.indexOf("[");
  const endIdx = cleaned.lastIndexOf("]");
  if (startIdx !== -1 && endIdx !== -1 && endIdx > startIdx) {
    cleaned = cleaned.substring(startIdx, endIdx + 1);
  }

  try {
    const parsed = JSON.parse(cleaned);
    if (!Array.isArray(parsed)) return null;

    const sections = parsed
      .filter((s: unknown) => {
        const section = s as Record<string, unknown>;
        return (
          typeof section.heading === "string" &&
          section.heading.trim().length > 0 &&
          typeof section.text === "string" &&
          section.text.trim().length > 0
        );
      })
      .map((s: unknown) => {
        const section = s as Record<string, unknown>;
        return { heading: (section.heading as string).trim(), text: (section.text as string).trim() };
      });

    return sections.length > 0 ? sections : null;
  } catch {
    return null;
  }
}

/**
 * Public wrapper that always returns sections -- uses tryParseClinicalNotesJSON
 * for strict parsing, with a plain-text fallback as last resort.
 */
export function parseClinicalNotesJSON(raw: string): ClinicalNoteSection[] {
  return tryParseClinicalNotesJSON(raw) || [{ heading: "Clinical Notes", text: raw.trim() }];
}

const MAX_RETRIES = 3;
const SYSTEM_PROMPT = "You are an experienced NHS GP creating clinical consultation notes. Write concisely and professionally using standard UK medical terminology. Only include information explicitly mentioned in the transcript. You MUST respond with ONLY a valid JSON array, no other text.";

const CORRECTION_PROMPT = `Your previous response was not valid JSON. Here is what you returned:

---
INVALID_OUTPUT
---

Fix this and return ONLY a valid JSON array of objects with "heading" and "text" fields, following the Calgary-Cambridge consultation model. No markdown, no code fences, no explanation -- ONLY the raw JSON array. Example: [{"heading":"Presenting Complaint","text":"..."}]`;

/**
 * Makes a single LLM call and returns the raw text output.
 */
async function callLLM(prompt: string, systemPrompt: string): Promise<string> {
  const client = getLLMClient();
  const output = await client.run("meta/meta-llama-3-70b-instruct" as `${string}/${string}`, {
    input: {
      prompt,
      max_tokens: 2048,
      temperature: 0.3,
      top_p: 0.9,
      system_prompt: systemPrompt,
    },
  });
  return Array.isArray(output) ? output.join("") : String(output);
}

/**
 * Generate Calgary-Cambridge clinical notes from a consultation transcript.
 * Retries up to MAX_RETRIES times if the model returns malformed JSON,
 * sending the bad output back with a correction prompt each time.
 * Returns structured JSON stored as a string for database persistence.
 */
export async function generateClinicalNotes(transcript: string): Promise<string> {
  const initialPrompt = CALGARY_CAMBRIDGE_PROMPT + transcript + "\n\n---\n\nRespond with ONLY the JSON array:";

  let lastRawOutput = "";

  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    const prompt = attempt === 1
      ? initialPrompt
      : CORRECTION_PROMPT.replace("INVALID_OUTPUT", lastRawOutput);

    const rawText = await callLLM(prompt, SYSTEM_PROMPT);
    lastRawOutput = rawText;

    const sections = tryParseClinicalNotesJSON(rawText);
    if (sections) {
      return JSON.stringify(sections);
    }

    console.warn(`Clinical notes attempt ${attempt}/${MAX_RETRIES} returned malformed JSON, retrying...`);
  }

  // All retries exhausted -- fall back to wrapping raw text as a single section
  console.error(`Clinical notes failed to produce valid JSON after ${MAX_RETRIES} attempts, using fallback`);
  const trimmed = lastRawOutput.trim();
  if (!trimmed) {
    return "[]";
  }
  const fallback: ClinicalNoteSection[] = [{ heading: "Clinical Notes", text: trimmed }];
  return JSON.stringify(fallback);
}
