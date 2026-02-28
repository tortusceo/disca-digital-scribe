/**
 * @jest-environment node
 *
 * Unit tests for Replicate API client wrappers.
 * Tests are mocked since we don't want to hit the actual API in tests.
 */

const mockRun = jest.fn();

jest.mock("replicate", () => {
  return jest.fn().mockImplementation(() => ({
    run: mockRun,
  }));
});

beforeEach(() => {
  jest.clearAllMocks();
  process.env.REPLICATE_API_TOKEN_S2T = "test-s2t-token";
  process.env.REPLICATE_API_TOKEN_LLM = "test-llm-token";
});

describe("transcribeChunk", () => {
  it("should call Whisper and return transcription text", async () => {
    mockRun.mockResolvedValue({
      transcription: "Hello, how can I help you today?",
      detected_language: "en",
    });

    const { transcribeChunk } = await import("@/lib/replicate");
    const result = await transcribeChunk("data:audio/webm;base64,test");

    expect(result.text).toBe("Hello, how can I help you today?");
    expect(result.language).toBe("en");
    expect(mockRun).toHaveBeenCalledTimes(1);
  });

  it("should return empty text when transcription is empty", async () => {
    mockRun.mockResolvedValue({ transcription: "", detected_language: "en" });

    const { transcribeChunk } = await import("@/lib/replicate");
    const result = await transcribeChunk("data:audio/webm;base64,test");

    expect(result.text).toBe("");
  });
});

describe("transcribeWithDiarisation", () => {
  it("should return diarised segments with speaker labels", async () => {
    mockRun.mockResolvedValue({
      segments: [
        { speaker: "SPEAKER_00", text: "Hello", start: 0, end: 1.5 },
        { speaker: "SPEAKER_01", text: "Hi doctor", start: 2.0, end: 3.5 },
      ],
      language: "en",
    });

    const { transcribeWithDiarisation } = await import("@/lib/replicate");
    const result = await transcribeWithDiarisation("data:audio/webm;base64,test", 2);

    expect(result.segments).toHaveLength(2);
    expect(result.segments[0].speaker).toBe("SPEAKER_00");
    expect(result.segments[1].text).toBe("Hi doctor");
    expect(result.text).toContain("SPEAKER_00: Hello");
    expect(result.text).toContain("SPEAKER_01: Hi doctor");
  });
});

describe("generateClinicalNotes", () => {
  it("should return structured JSON on first attempt when valid", async () => {
    const llmResponse = '[{"heading":"Presenting Complaint","text":"Patient presents with headache."}]';
    mockRun.mockResolvedValue([llmResponse]);

    const { generateClinicalNotes } = await import("@/lib/replicate");
    const result = await generateClinicalNotes("Doctor: Hello\nPatient: I have a headache");
    const parsed = JSON.parse(result);

    expect(parsed).toHaveLength(1);
    expect(parsed[0].heading).toBe("Presenting Complaint");
    expect(mockRun).toHaveBeenCalledTimes(1);
  });

  it("should handle markdown-fenced JSON on first attempt", async () => {
    const llmResponse = '```json\n[{"heading":"PMH","text":"No significant past history."}]\n```';
    mockRun.mockResolvedValue([llmResponse]);

    const { generateClinicalNotes } = await import("@/lib/replicate");
    const result = await generateClinicalNotes("test");
    const parsed = JSON.parse(result);

    expect(parsed[0].heading).toBe("PMH");
    expect(mockRun).toHaveBeenCalledTimes(1);
  });

  it("should retry with correction prompt when first attempt returns malformed JSON", async () => {
    const badResponse = "Here are the clinical notes: Presenting Complaint...";
    const goodResponse = '[{"heading":"Presenting Complaint","text":"Headache for 3 days."}]';

    mockRun
      .mockResolvedValueOnce([badResponse])
      .mockResolvedValueOnce([goodResponse]);

    const { generateClinicalNotes } = await import("@/lib/replicate");
    const result = await generateClinicalNotes("test transcript");
    const parsed = JSON.parse(result);

    expect(mockRun).toHaveBeenCalledTimes(2);
    expect(parsed[0].heading).toBe("Presenting Complaint");

    const correctionCall = mockRun.mock.calls[1][1].input.prompt;
    expect(correctionCall).toContain("not valid JSON");
    expect(correctionCall).toContain(badResponse);
  });

  it("should retry up to 3 times before falling back", async () => {
    mockRun.mockResolvedValue(["still not valid json"]);

    const { generateClinicalNotes } = await import("@/lib/replicate");
    const result = await generateClinicalNotes("test");
    const parsed = JSON.parse(result);

    expect(mockRun).toHaveBeenCalledTimes(3);
    expect(parsed).toHaveLength(1);
    expect(parsed[0].heading).toBe("Clinical Notes");
    expect(parsed[0].text).toContain("still not valid json");
  });

  it("should succeed on third attempt after two failures", async () => {
    mockRun
      .mockResolvedValueOnce(["bad output 1"])
      .mockResolvedValueOnce(["bad output 2"])
      .mockResolvedValueOnce(['[{"heading":"PC","text":"Fixed!"}]']);

    const { generateClinicalNotes } = await import("@/lib/replicate");
    const result = await generateClinicalNotes("test");
    const parsed = JSON.parse(result);

    expect(mockRun).toHaveBeenCalledTimes(3);
    expect(parsed[0].heading).toBe("PC");
    expect(parsed[0].text).toBe("Fixed!");
  });
});

describe("tryParseClinicalNotesJSON", () => {
  it("should return sections for valid JSON array", async () => {
    const { tryParseClinicalNotesJSON } = await import("@/lib/replicate");
    const result = tryParseClinicalNotesJSON('[{"heading":"PC","text":"Headache"}]');
    expect(result).toHaveLength(1);
    expect(result![0]).toEqual({ heading: "PC", text: "Headache" });
  });

  it("should return null for plain text (not JSON)", async () => {
    const { tryParseClinicalNotesJSON } = await import("@/lib/replicate");
    expect(tryParseClinicalNotesJSON("This is not JSON at all")).toBeNull();
  });

  it("should return null for empty string", async () => {
    const { tryParseClinicalNotesJSON } = await import("@/lib/replicate");
    expect(tryParseClinicalNotesJSON("")).toBeNull();
    expect(tryParseClinicalNotesJSON("   ")).toBeNull();
  });

  it("should return null for empty array", async () => {
    const { tryParseClinicalNotesJSON } = await import("@/lib/replicate");
    expect(tryParseClinicalNotesJSON("[]")).toBeNull();
  });

  it("should return null for sections with empty text", async () => {
    const { tryParseClinicalNotesJSON } = await import("@/lib/replicate");
    expect(tryParseClinicalNotesJSON('[{"heading":"PC","text":""}]')).toBeNull();
    expect(tryParseClinicalNotesJSON('[{"heading":"PC","text":"   "}]')).toBeNull();
  });

  it("should return null for sections with empty heading", async () => {
    const { tryParseClinicalNotesJSON } = await import("@/lib/replicate");
    expect(tryParseClinicalNotesJSON('[{"heading":"","text":"Some text"}]')).toBeNull();
  });

  it("should return null for array with no valid sections", async () => {
    const { tryParseClinicalNotesJSON } = await import("@/lib/replicate");
    expect(tryParseClinicalNotesJSON('[{"bad":true}]')).toBeNull();
  });

  it("should strip markdown code fences", async () => {
    const { tryParseClinicalNotesJSON } = await import("@/lib/replicate");
    const result = tryParseClinicalNotesJSON('```json\n[{"heading":"PC","text":"Test"}]\n```');
    expect(result).not.toBeNull();
    expect(result![0].heading).toBe("PC");
  });

  it("should extract JSON from surrounding preamble text", async () => {
    const { tryParseClinicalNotesJSON } = await import("@/lib/replicate");
    const result = tryParseClinicalNotesJSON('Here are the notes:\n[{"heading":"PC","text":"Test"}]\nDone.');
    expect(result).not.toBeNull();
    expect(result![0].heading).toBe("PC");
  });

  it("should filter out entries missing heading or text and keep valid ones", async () => {
    const { tryParseClinicalNotesJSON } = await import("@/lib/replicate");
    const result = tryParseClinicalNotesJSON('[{"heading":"PC","text":"OK"},{"bad":true},{"heading":"PMH","text":"None"}]');
    expect(result).toHaveLength(2);
  });

  it("should trim heading and text values", async () => {
    const { tryParseClinicalNotesJSON } = await import("@/lib/replicate");
    const result = tryParseClinicalNotesJSON('[{"heading":"  PC  ","text":"  Headache  "}]');
    expect(result![0]).toEqual({ heading: "PC", text: "Headache" });
  });
});

describe("parseClinicalNotesJSON (fallback wrapper)", () => {
  it("should return sections for valid JSON", async () => {
    const { parseClinicalNotesJSON } = await import("@/lib/replicate");
    const result = parseClinicalNotesJSON('[{"heading":"PC","text":"Headache"}]');
    expect(result[0].heading).toBe("PC");
  });

  it("should return fallback section for unparseable text", async () => {
    const { parseClinicalNotesJSON } = await import("@/lib/replicate");
    const result = parseClinicalNotesJSON("This is not JSON at all");
    expect(result).toHaveLength(1);
    expect(result[0].heading).toBe("Clinical Notes");
    expect(result[0].text).toBe("This is not JSON at all");
  });
});
