/**
 * @jest-environment node
 *
 * Unit tests for auth utility functions.
 * Tests credential validation, JWT creation/verification.
 * Uses node environment since auth runs server-side and needs TextEncoder.
 */

// Mock next/headers so we can test without a real request context
jest.mock("next/headers", () => ({
  cookies: jest.fn(() => ({
    get: jest.fn(),
    set: jest.fn(),
    delete: jest.fn(),
  })),
}));

describe("validateCredentials", () => {
  const originalEnv = process.env;

  beforeEach(() => {
    jest.resetModules();
    process.env = {
      ...originalEnv,
      SCRIBE_USERNAME: "testuser",
      SCRIBE_PASSWORD: "testpass",
      JWT_SECRET: "test-jwt-secret-at-least-32-characters-long!!!",
    };
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  it("should return true for valid credentials", async () => {
    const { validateCredentials } = await import("@/lib/auth");
    expect(validateCredentials("testuser", "testpass")).toBe(true);
  });

  it("should return false for invalid username", async () => {
    const { validateCredentials } = await import("@/lib/auth");
    expect(validateCredentials("wronguser", "testpass")).toBe(false);
  });

  it("should return false for invalid password", async () => {
    const { validateCredentials } = await import("@/lib/auth");
    expect(validateCredentials("testuser", "wrongpass")).toBe(false);
  });

  it("should return false for empty credentials", async () => {
    const { validateCredentials } = await import("@/lib/auth");
    expect(validateCredentials("", "")).toBe(false);
  });
});

describe("JWT token lifecycle", () => {
  beforeEach(() => {
    jest.resetModules();
    process.env.JWT_SECRET = "test-jwt-secret-at-least-32-characters-long!!!";
  });

  it("should create and verify a valid token", async () => {
    const { createSessionToken, verifySessionToken } = await import("@/lib/auth");
    const token = await createSessionToken();
    expect(typeof token).toBe("string");
    expect(token.split(".")).toHaveLength(3);

    const payload = await verifySessionToken(token);
    expect(payload).not.toBeNull();
    expect(payload?.role).toBe("researcher");
  });

  it("should return null for an invalid token", async () => {
    const { verifySessionToken } = await import("@/lib/auth");
    const result = await verifySessionToken("invalid.jwt.token");
    expect(result).toBeNull();
  });

  it("should return null for an empty token", async () => {
    const { verifySessionToken } = await import("@/lib/auth");
    const result = await verifySessionToken("");
    expect(result).toBeNull();
  });
});
