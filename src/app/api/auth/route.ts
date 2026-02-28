import { NextRequest, NextResponse } from "next/server";
import { validateCredentials, createSessionToken, setAuthCookie, clearAuthCookie } from "@/lib/auth";

/** POST /api/auth - Login with shared credentials */
export async function POST(request: NextRequest) {
  try {
    const { username, password } = await request.json();

    if (!username || !password) {
      return NextResponse.json({ error: "Username and password are required" }, { status: 400 });
    }

    if (!validateCredentials(username, password)) {
      return NextResponse.json({ error: "Invalid credentials" }, { status: 401 });
    }

    const token = await createSessionToken();
    await setAuthCookie(token);

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "Login failed" }, { status: 500 });
  }
}

/** DELETE /api/auth - Logout */
export async function DELETE() {
  await clearAuthCookie();
  return NextResponse.json({ success: true });
}
