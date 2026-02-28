"use client";

import { useRouter } from "next/navigation";
import WarningBanner from "./WarningBanner";

/**
 * Main application shell wrapping authenticated pages.
 * Provides the top nav bar, warning banner, and logout functionality.
 */
export default function AppShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();

  async function handleLogout() {
    await fetch("/api/auth", { method: "DELETE" });
    router.push("/login");
    router.refresh();
  }

  return (
    <div className="min-h-screen flex flex-col">
      <WarningBanner />
      <header className="bg-white border-b border-slate-200 px-4 py-3">
        <div className="max-w-5xl mx-auto flex items-center justify-between">
          <a href="/" className="flex items-center gap-2">
            <span className="text-lg font-bold text-slate-900">DiSCa</span>
            <span className="text-sm text-slate-500 hidden sm:inline">Digital Scribe</span>
          </a>
          <nav className="flex items-center gap-4">
            <a href="/" className="text-sm text-slate-600 hover:text-slate-900">
              Sessions
            </a>
            <a href="/export" className="text-sm text-slate-600 hover:text-slate-900">
              Export
            </a>
            <button
              onClick={handleLogout}
              className="text-sm text-slate-500 hover:text-red-600 transition-colors cursor-pointer"
            >
              Sign Out
            </button>
          </nav>
        </div>
      </header>
      <main className="flex-1">
        <div className="max-w-5xl mx-auto px-4 py-6">{children}</div>
      </main>
    </div>
  );
}
