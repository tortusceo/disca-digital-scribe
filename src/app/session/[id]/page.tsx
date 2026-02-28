"use client";

import { useState, useEffect } from "react";
import { useParams } from "next/navigation";
import AppShell from "@/components/AppShell";
import { useAudioRecorder } from "@/hooks/useAudioRecorder";
import { useSpeechRecognition } from "@/hooks/useSpeechRecognition";
import type { SessionWithRelations, DiarisedSegment, ClinicalNoteSection } from "@/lib/types";

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60).toString().padStart(2, "0");
  const s = (seconds % 60).toString().padStart(2, "0");
  return `${m}:${s}`;
}

function blobToDataUri(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

type ActiveTab = "transcript" | "notes";

/** Parses stored JSON clinical notes and renders them as styled sections */
function ClinicalNotesView({ content }: { content: string }) {
  const trimmed = (content || "").trim();

  if (!trimmed || trimmed === "[]" || trimmed === "null" || trimmed === "undefined") {
    return <EmptyNotesMessage />;
  }

  let sections: ClinicalNoteSection[] = [];
  try {
    const parsed = JSON.parse(trimmed);
    if (Array.isArray(parsed)) {
      sections = parsed.filter(
        (s: unknown) => {
          const sec = s as Record<string, unknown>;
          return (
            typeof sec.heading === "string" &&
            sec.heading.toString().trim().length > 0 &&
            typeof sec.text === "string" &&
            sec.text.toString().trim().length > 0
          );
        },
      ) as ClinicalNoteSection[];
    }
  } catch {
    // Content is not valid JSON -- show as plain text if it has substance
    if (trimmed.length > 0) {
      return (
        <div className="prose prose-sm max-w-none text-slate-700">
          <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed">{trimmed}</pre>
        </div>
      );
    }
    return <EmptyNotesMessage />;
  }

  if (sections.length === 0) {
    return <EmptyNotesMessage />;
  }

  return (
    <div className="space-y-5">
      {sections.map((section, i) => (
        <div key={i}>
          <h3 className="text-sm font-semibold text-slate-900 mb-1.5 border-b border-slate-100 pb-1">
            {section.heading}
          </h3>
          <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-wrap">
            {section.text}
          </p>
        </div>
      ))}
    </div>
  );
}

function EmptyNotesMessage() {
  return (
    <div className="text-center py-8">
      <p className="text-sm text-slate-500 mb-1">No clinical notes were generated for this session.</p>
      <p className="text-xs text-slate-400">
        This can happen if the recording was too short or contained no recognisable clinical content.
      </p>
    </div>
  );
}

export default function SessionPage() {
  const params = useParams();
  const sessionId = params.id as string;

  const [session, setSession] = useState<SessionWithRelations | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [transcript, setTranscript] = useState("");
  const [diarisedSegments, setDiarisedSegments] = useState<DiarisedSegment[]>([]);
  const [notes, setNotes] = useState("");
  const [activeTab, setActiveTab] = useState<ActiveTab>("transcript");
  const [processing, setProcessing] = useState("");
  const [error, setError] = useState("");

  const { state: recordingState, elapsedSeconds, error: recError, startRecording: startAudio, stopRecording: stopAudio, getAudioBlob } =
    useAudioRecorder();

  const { transcript: liveTranscript, interimText, isSupported: speechSupported, start: startSpeech, stop: stopSpeech } =
    useSpeechRecognition("en-GB");

  async function startRecording() {
    await startAudio();
    if (speechSupported) startSpeech();
  }

  function stopRecording() {
    stopAudio();
    stopSpeech();
  }

  useEffect(() => {
    loadSession();
  }, [sessionId]); // eslint-disable-line react-hooks/exhaustive-deps

  async function loadSession() {
    try {
      const res = await fetch(`/api/sessions/${sessionId}`);
      if (!res.ok) return;
      const data = await res.json();
      setSession(data.session);
      if (data.audioUrl) setAudioUrl(data.audioUrl);
      if (data.session.transcript) {
        setTranscript(data.session.transcript.raw_text);
        if (data.session.transcript.diarised_segments?.length) {
          setDiarisedSegments(data.session.transcript.diarised_segments);
        }
      }
      if (data.session.clinical_note) {
        setNotes(data.session.clinical_note.content);
      }
    } catch {
      setError("Failed to load session");
    }
  }

  async function handleStopAndProcess() {
    stopRecording();
    const blob = getAudioBlob();
    if (!blob) return;

    try {
      // Upload audio
      setProcessing("Uploading audio...");
      const formData = new FormData();
      formData.append("audio", blob, "recording.webm");
      await fetch(`/api/sessions/${sessionId}/audio`, { method: "POST", body: formData });

      // Update session duration
      await fetch(`/api/sessions/${sessionId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "transcribing", durationSeconds: elapsedSeconds }),
      });

      // Run diarisation on full audio
      setProcessing("Running speaker diarisation...");
      const dataUri = await blobToDataUri(blob);
      const diarRes = await fetch("/api/diarise", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId, audioDataUri: dataUri }),
      });

      if (diarRes.ok) {
        const diarData = await diarRes.json();
        setTranscript(diarData.text);
        setDiarisedSegments(diarData.segments);

        // Generate clinical notes
        setProcessing("Generating clinical notes...");
        const notesRes = await fetch("/api/generate-notes", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sessionId, transcript: diarData.text }),
        });

        if (notesRes.ok) {
          const notesData = await notesRes.json();
          setNotes(notesData.notes);
          setActiveTab("notes");
        }
      }

      setProcessing("");
      loadSession();
    } catch (err) {
      setProcessing("");
      setError(`Processing failed: ${err}`);
    }
  }

  const isRecording = recordingState === "recording";
  const isCompleted = session?.status === "completed";

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              {session?.title || "Recording Session"}
            </h1>
            <p className="text-sm text-slate-500">
              GP: {session?.gp_identifier || "..."} &middot;
              Scenario: {session?.scenario_id || "—"} &middot;
              Condition: {session?.condition === "non_scribed" ? "Non-scribed" : "Scribed"}
            </p>
          </div>
          <div className="flex items-center gap-3">
            {session?.status && (
              <span
                className={`px-2.5 py-1 rounded-full text-xs font-medium ${
                  session.status === "completed"
                    ? "bg-green-100 text-green-700"
                    : session.status === "error"
                      ? "bg-red-100 text-red-700"
                      : session.status === "recording"
                        ? "bg-red-100 text-red-700"
                        : "bg-blue-100 text-blue-700"
                }`}
              >
                {session.status.replace("_", " ")}
              </span>
            )}
          </div>
        </div>

        {/* Recording Controls */}
        {!isCompleted && (
          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4">
                {!isRecording && recordingState === "idle" && (
                  <button
                    onClick={startRecording}
                    className="flex items-center gap-2 px-6 py-3 bg-red-600 text-white font-medium
                      rounded-full hover:bg-red-700 transition-colors cursor-pointer"
                  >
                    <span className="w-3 h-3 bg-white rounded-full" />
                    Start Recording
                  </button>
                )}
                {isRecording && (
                  <button
                    onClick={handleStopAndProcess}
                    className="flex items-center gap-2 px-6 py-3 bg-slate-800 text-white font-medium
                      rounded-full hover:bg-slate-900 transition-colors cursor-pointer"
                  >
                    <span className="w-3 h-3 bg-red-500 rounded-sm" />
                    Stop Recording
                  </button>
                )}
                {isRecording && (
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 bg-red-500 rounded-full animate-pulse" />
                    <span className="text-lg font-mono text-slate-700">{formatTime(elapsedSeconds)}</span>
                  </div>
                )}
              </div>

              {processing && (
                <div className="flex items-center gap-2 text-sm text-blue-600">
                  <span className="w-4 h-4 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
                  {processing}
                </div>
              )}
            </div>

            {(recError || error) && (
              <div className="mt-4 bg-red-50 border border-red-200 rounded-lg p-3" role="alert">
                <p className="text-sm text-red-700">{recError || error}</p>
              </div>
            )}
          </div>
        )}

        {/* Audio Playback (when completed) */}
        {isCompleted && audioUrl && (
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <audio controls src={audioUrl} className="w-full" />
          </div>
        )}

        {/* Tabs */}
        <div className="border-b border-slate-200">
          <nav className="flex gap-6">
            <button
              onClick={() => setActiveTab("transcript")}
              className={`pb-3 text-sm font-medium border-b-2 transition-colors cursor-pointer ${
                activeTab === "transcript"
                  ? "border-blue-600 text-blue-600"
                  : "border-transparent text-slate-500 hover:text-slate-700"
              }`}
            >
              Transcript
            </button>
            <button
              onClick={() => setActiveTab("notes")}
              className={`pb-3 text-sm font-medium border-b-2 transition-colors cursor-pointer ${
                activeTab === "notes"
                  ? "border-blue-600 text-blue-600"
                  : "border-transparent text-slate-500 hover:text-slate-700"
              }`}
            >
              Clinical Notes
            </button>
          </nav>
        </div>

        {/* Content */}
        <div className="bg-white border border-slate-200 rounded-xl p-6 min-h-[300px]">
          {activeTab === "transcript" && (
            <div>
              {diarisedSegments.length > 0 ? (
                <div className="space-y-3">
                  {diarisedSegments.map((seg, i) => (
                    <div key={i} className="flex gap-3">
                      <span
                        className={`px-2 py-0.5 rounded text-xs font-medium flex-shrink-0 h-fit mt-0.5 ${
                          seg.speaker.includes("0") || seg.speaker.toLowerCase().includes("doctor")
                            ? "bg-blue-100 text-blue-700"
                            : "bg-emerald-100 text-emerald-700"
                        }`}
                      >
                        {seg.speaker}
                      </span>
                      <p className="text-sm text-slate-700 leading-relaxed">{seg.text}</p>
                    </div>
                  ))}
                </div>
              ) : isRecording ? (
                <div>
                  {!speechSupported && (
                    <p className="text-xs text-amber-600 mb-3">
                      Live preview not available in this browser. The full transcript will appear after recording stops.
                    </p>
                  )}
                  <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-wrap">
                    {liveTranscript}
                    {interimText && (
                      <span className="text-slate-400">{liveTranscript ? " " : ""}{interimText}</span>
                    )}
                    {!liveTranscript && !interimText && (
                      <span className="text-slate-400 italic">Listening... speak to see transcription appear here.</span>
                    )}
                  </p>
                </div>
              ) : transcript ? (
                <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-wrap">{transcript}</p>
              ) : (
                <p className="text-sm text-slate-400 italic">
                  No transcript yet. Start recording to begin.
                </p>
              )}
            </div>
          )}

          {activeTab === "notes" && (
            <div>
              {notes ? (
                <ClinicalNotesView content={notes} />
              ) : (
                <p className="text-sm text-slate-400 italic">
                  Clinical notes will be generated after the recording is processed.
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
