import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";

const COOKIE_NAME = "disca_session";
const JWT_SECRET_RAW = process.env.JWT_SECRET || "dev-secret-change-in-production-minimum-32-characters-long!!";

function getJwtSecret() {
  return new TextEncoder().encode(JWT_SECRET_RAW);
}

/**
 * Validates credentials against the shared environment variables.
 * Returns true if credentials match.
 */
export function validateCredentials(username: string, password: string): boolean {
  const validUser = process.env.SCRIBE_USERNAME || "disca";
  const validPass = process.env.SCRIBE_PASSWORD || "changeme";
  return username === validUser && password === validPass;
}

/** Creates a signed JWT with 7-day expiry */
export async function createSessionToken(): Promise<string> {
  return new SignJWT({ role: "researcher" })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(getJwtSecret());
}

/** Verifies a JWT and returns the payload, or null if invalid */
export async function verifySessionToken(token: string): Promise<{ role: string } | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecret());
    return payload as { role: string };
  } catch {
    return null;
  }
}

/** Sets the auth cookie after successful login */
export async function setAuthCookie(token: string): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 60 * 60 * 24 * 7, // 7 days
    path: "/",
  });
}

/** Removes the auth cookie on logout */
export async function clearAuthCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(COOKIE_NAME);
}

/** Checks if the current request has a valid session, usable in server components */
export async function getServerSession(): Promise<{ role: string } | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;
  if (!token) return null;
  return verifySessionToken(token);
}
