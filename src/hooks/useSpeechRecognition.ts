"use client";

import { useState, useRef, useCallback } from "react";

interface SpeechRecognitionEvent extends Event {
  results: SpeechRecognitionResultList;
  resultIndex: number;
}

interface SpeechRecognitionInstance extends EventTarget {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((event: SpeechRecognitionEvent) => void) | null;
  onerror: ((event: Event & { error: string }) => void) | null;
  onend: (() => void) | null;
}

function getSpeechRecognitionConstructor(): (new () => SpeechRecognitionInstance) | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as Record<string, unknown>;
  return (w.SpeechRecognition || w.webkitSpeechRecognition) as (new () => SpeechRecognitionInstance) | null;
}

interface UseSpeechRecognitionReturn {
  transcript: string;
  interimText: string;
  isSupported: boolean;
  start: () => void;
  stop: () => void;
  reset: () => void;
}

const RESTART_DELAY_MS = 250;

/**
 * Hook for real-time streaming speech-to-text using the browser's
 * Web Speech API. Creates a fresh recognition instance on each restart
 * to avoid Chrome's tendency to silently drop sessions.
 */
export function useSpeechRecognition(lang: string = "en-GB"): UseSpeechRecognitionReturn {
  const [transcript, setTranscript] = useState("");
  const [interimText, setInterimText] = useState("");

  const isRunningRef = useRef(false);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const restartTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const transcriptRef = useRef("");

  const SpeechRecognition = getSpeechRecognitionConstructor();
  const isSupported = SpeechRecognition !== null;

  const createRecognition = useCallback(() => {
    if (!SpeechRecognition) return null;

    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = lang;
    recognition.maxAlternatives = 1;

    recognition.onresult = (event: SpeechRecognitionEvent) => {
      let finalChunk = "";
      let interim = "";

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        const text = result[0].transcript;
        if (result.isFinal) {
          finalChunk += text;
        } else {
          interim += text;
        }
      }

      if (finalChunk) {
        const trimmed = finalChunk.trim();
        transcriptRef.current = transcriptRef.current
          ? transcriptRef.current + " " + trimmed
          : trimmed;
        setTranscript(transcriptRef.current);
      }
      setInterimText(interim);
    };

    recognition.onerror = (event) => {
      if (event.error === "no-speech" || event.error === "aborted") {
        return;
      }
      if (event.error === "network") {
        // Network-based recognition temporarily unavailable, will retry on end
        return;
      }
      console.warn("Speech recognition error:", event.error);
    };

    recognition.onend = () => {
      // Browser terminated the session -- spin up a fresh instance after a short delay
      if (isRunningRef.current) {
        restartTimerRef.current = setTimeout(() => {
          if (!isRunningRef.current) return;

          // Tear down the old instance and create a new one
          recognitionRef.current = null;
          const fresh = createRecognition();
          if (fresh) {
            recognitionRef.current = fresh;
            try {
              fresh.start();
            } catch {
              // Retry once more after another delay
              restartTimerRef.current = setTimeout(() => {
                if (!isRunningRef.current) return;
                try {
                  fresh.start();
                } catch {
                  console.warn("Speech recognition failed to restart");
                }
              }, RESTART_DELAY_MS * 2);
            }
          }
        }, RESTART_DELAY_MS);
      }
    };

    return recognition;
  }, [SpeechRecognition, lang]);

  const start = useCallback(() => {
    if (!SpeechRecognition || isRunningRef.current) return;

    isRunningRef.current = true;
    const recognition = createRecognition();
    if (recognition) {
      recognitionRef.current = recognition;
      try {
        recognition.start();
      } catch {
        // Safe to ignore
      }
    }
  }, [SpeechRecognition, createRecognition]);

  const stop = useCallback(() => {
    isRunningRef.current = false;
    setInterimText("");

    if (restartTimerRef.current) {
      clearTimeout(restartTimerRef.current);
      restartTimerRef.current = null;
    }

    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch {
        // Already stopped
      }
      recognitionRef.current = null;
    }
  }, []);

  const reset = useCallback(() => {
    transcriptRef.current = "";
    setTranscript("");
    setInterimText("");
  }, []);

  return {
    transcript,
    interimText,
    isSupported,
    start,
    stop,
    reset,
  };
}
