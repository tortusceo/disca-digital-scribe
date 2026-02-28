"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import AppShell from "@/components/AppShell";
import type { Session } from "@/lib/types";

function formatDate(dateStr: string): string {
  return new Date(dateStr).toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatDuration(seconds: number | null): string {
  if (!seconds) return "—";
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}m ${s}s`;
}

const STATUS_STYLES: Record<string, string> = {
  recording: "bg-red-100 text-red-700",
  transcribing: "bg-blue-100 text-blue-700",
  generating_notes: "bg-purple-100 text-purple-700",
  completed: "bg-green-100 text-green-700",
  error: "bg-red-100 text-red-700",
};

export default function DashboardPage() {
  const router = useRouter();
  const [sessions, setSessions] = useState<Session[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadSessions();
  }, []);

  async function loadSessions() {
    try {
      const res = await fetch("/api/sessions");
      if (res.ok) {
        const data = await res.json();
        setSessions(data.sessions);
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleDelete(id: string) {
    if (!confirm("Delete this session? This cannot be undone.")) return;
    await fetch(`/api/sessions/${id}`, { method: "DELETE" });
    setSessions((prev) => prev.filter((s) => s.id !== id));
  }

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-xl font-bold text-slate-900">Recording Sessions</h1>
          <button
            onClick={() => router.push("/session/new")}
            className="px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg
              hover:bg-blue-700 transition-colors cursor-pointer"
          >
            New Session
          </button>
        </div>

        {loading ? (
          <div className="text-center py-12">
            <span className="text-slate-400">Loading sessions...</span>
          </div>
        ) : sessions.length === 0 ? (
          <div className="text-center py-12 bg-white border border-slate-200 rounded-xl">
            <p className="text-slate-500 mb-4">No recording sessions yet</p>
            <button
              onClick={() => router.push("/session/new")}
              className="px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg
                hover:bg-blue-700 transition-colors cursor-pointer"
            >
              Create First Session
            </button>
          </div>
        ) : (
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50">
                  <th className="text-left px-4 py-3 font-medium text-slate-600">Date</th>
                  <th className="text-left px-4 py-3 font-medium text-slate-600">GP</th>
                  <th className="text-left px-4 py-3 font-medium text-slate-600">Scenario</th>
                  <th className="text-left px-4 py-3 font-medium text-slate-600">Condition</th>
                  <th className="text-left px-4 py-3 font-medium text-slate-600">Duration</th>
                  <th className="text-left px-4 py-3 font-medium text-slate-600">Status</th>
                  <th className="text-right px-4 py-3 font-medium text-slate-600">Actions</th>
                </tr>
              </thead>
              <tbody>
                {sessions.map((s) => (
                  <tr
                    key={s.id}
                    className="border-b border-slate-100 hover:bg-slate-50 cursor-pointer"
                    onClick={() => router.push(`/session/${s.id}`)}
                  >
                    <td className="px-4 py-3 text-slate-700">{formatDate(s.created_at)}</td>
                    <td className="px-4 py-3 text-slate-700 font-medium">{s.gp_identifier}</td>
                    <td className="px-4 py-3 text-slate-500">{s.scenario_id || "—"}</td>
                    <td className="px-4 py-3">
                      <span className="text-xs text-slate-600">
                        {s.condition === "non_scribed" ? "Non-scribed" : "Scribed"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-500">{formatDuration(s.duration_seconds)}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                          STATUS_STYLES[s.status] || "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {s.status.replace("_", " ")}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDelete(s.id);
                        }}
                        className="text-xs text-red-500 hover:text-red-700 cursor-pointer"
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </AppShell>
  );
}
