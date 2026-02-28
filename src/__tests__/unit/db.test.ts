/**
 * Unit tests for database helper functions.
 * Uses mocked Supabase client to test query construction and error handling.
 */

const mockSelect = jest.fn();
const mockInsert = jest.fn();
const mockUpdate = jest.fn();
const mockDelete = jest.fn();
const mockEq = jest.fn();
const mockOrder = jest.fn();
const mockSingle = jest.fn();
const mockUpload = jest.fn();
const mockRemove = jest.fn();
const mockCreateSignedUrl = jest.fn();

const chainable = () => ({
  eq: mockEq.mockReturnThis(),
  order: mockOrder,
  single: mockSingle,
  select: mockSelect.mockImplementation(() => chainable()),
});

const mockFrom = jest.fn(() => ({
  select: mockSelect.mockImplementation(() => ({
    eq: mockEq.mockImplementation(() => ({
      single: mockSingle,
    })),
    order: mockOrder,
    single: mockSingle,
  })),
  insert: mockInsert.mockImplementation(() => ({
    select: mockSelect.mockImplementation(() => ({
      single: mockSingle,
    })),
  })),
  update: mockUpdate.mockImplementation(() => ({
    eq: mockEq.mockImplementation(() => ({
      select: mockSelect.mockImplementation(() => ({
        single: mockSingle,
      })),
    })),
  })),
  delete: mockDelete.mockImplementation(() => ({
    eq: mockEq,
  })),
}));

const mockStorage = {
  from: jest.fn(() => ({
    upload: mockUpload,
    remove: mockRemove,
    createSignedUrl: mockCreateSignedUrl,
  })),
};

jest.mock("@/lib/supabase", () => ({
  getSupabaseAdmin: () => ({
    from: mockFrom,
    storage: mockStorage,
  }),
  AUDIO_BUCKET: "audio-recordings",
}));

import type { Session, CreateSessionPayload } from "@/lib/types";

beforeEach(() => {
  jest.clearAllMocks();
});

describe("createSession", () => {
  it("should insert a new session and return it", async () => {
    const { createSession } = await import("@/lib/db");

    const mockSession: Session = {
      id: "test-uuid",
      created_at: "2026-02-28T00:00:00Z",
      updated_at: "2026-02-28T00:00:00Z",
      title: "Test Session",
      status: "recording",
      duration_seconds: null,
      gp_identifier: "GP001",
      scenario_id: "S01",
      condition: "scribed",
      metadata: {},
    };

    mockSingle.mockResolvedValue({ data: mockSession, error: null });

    const payload: CreateSessionPayload = {
      gp_identifier: "GP001",
      scenario_id: "S01",
      condition: "scribed",
    };

    const result = await createSession(payload);
    expect(result.gp_identifier).toBe("GP001");
    expect(result.status).toBe("recording");
    expect(mockFrom).toHaveBeenCalledWith("sessions");
  });

  it("should throw on database error", async () => {
    const { createSession } = await import("@/lib/db");

    mockSingle.mockResolvedValue({
      data: null,
      error: { message: "Database connection failed" },
    });

    await expect(
      createSession({ gp_identifier: "GP001", scenario_id: "S01", condition: "scribed" }),
    ).rejects.toThrow("Failed to create session");
  });
});

describe("listSessions", () => {
  it("should return sessions ordered by created_at desc", async () => {
    const { listSessions } = await import("@/lib/db");

    const mockSessions = [
      { id: "1", gp_identifier: "GP001", status: "completed" },
      { id: "2", gp_identifier: "GP002", status: "recording" },
    ];

    mockOrder.mockResolvedValue({ data: mockSessions, error: null });

    const result = await listSessions();
    expect(result).toHaveLength(2);
    expect(mockFrom).toHaveBeenCalledWith("sessions");
  });
});

describe("getAudioUrl", () => {
  it("should return a signed URL for audio files", async () => {
    const { getAudioUrl } = await import("@/lib/db");

    mockCreateSignedUrl.mockResolvedValue({
      data: { signedUrl: "https://supabase.co/storage/signed/test" },
    });

    const url = await getAudioUrl("test-session/recording.webm");
    expect(url).toBe("https://supabase.co/storage/signed/test");
    expect(mockStorage.from).toHaveBeenCalledWith("audio-recordings");
  });

  it("should throw when signed URL generation fails", async () => {
    const { getAudioUrl } = await import("@/lib/db");

    mockCreateSignedUrl.mockResolvedValue({ data: null });

    await expect(getAudioUrl("missing/file.webm")).rejects.toThrow("Failed to generate audio URL");
  });
});
