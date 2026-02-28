"use client";

import { useState, FormEvent } from "react";
import { useRouter } from "next/navigation";
import AppShell from "@/components/AppShell";

export default function NewSessionPage() {
  const router = useRouter();
  const [gpId, setGpId] = useState("");
  const [scenarioId, setScenarioId] = useState("");
  const [condition, setCondition] = useState<"scribed" | "non_scribed">("scribed");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const res = await fetch("/api/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          gp_identifier: gpId,
          scenario_id: scenarioId,
          condition,
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        setError(data.error || "Failed to create session");
        return;
      }

      const { session } = await res.json();
      router.push(`/session/${session.id}`);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AppShell>
      <div className="max-w-lg mx-auto">
        <h1 className="text-xl font-bold text-slate-900 mb-6">New Recording Session</h1>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label htmlFor="gpId" className="block text-sm font-medium text-slate-700 mb-1">
              GP Identifier *
            </label>
            <input
              id="gpId"
              type="text"
              value={gpId}
              onChange={(e) => setGpId(e.target.value)}
              required
              placeholder="e.g. GP001"
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900
                focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
            <p className="text-xs text-slate-500 mt-1">Anonymised identifier for the participating GP</p>
          </div>

          <div>
            <label htmlFor="scenarioId" className="block text-sm font-medium text-slate-700 mb-1">
              Scenario ID
            </label>
            <input
              id="scenarioId"
              type="text"
              value={scenarioId}
              onChange={(e) => setScenarioId(e.target.value)}
              placeholder="e.g. S01"
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900
                focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
            <p className="text-xs text-slate-500 mt-1">Clinical scenario identifier (if applicable)</p>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-2">Condition *</label>
            <div className="flex gap-4">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="condition"
                  value="scribed"
                  checked={condition === "scribed"}
                  onChange={() => setCondition("scribed")}
                  className="text-blue-600"
                />
                <span className="text-sm text-slate-700">Scribed</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="condition"
                  value="non_scribed"
                  checked={condition === "non_scribed"}
                  onChange={() => setCondition("non_scribed")}
                  className="text-blue-600"
                />
                <span className="text-sm text-slate-700">Non-scribed</span>
              </label>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Scribed: GP sees live transcription. Non-scribed: recording runs in background.
            </p>
          </div>

          {error && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-3" role="alert">
              <p className="text-sm text-red-700">{error}</p>
            </div>
          )}

          <div className="flex gap-3 pt-2">
            <button
              type="submit"
              disabled={loading}
              className="flex-1 py-2.5 px-4 bg-blue-600 text-white font-medium rounded-lg
                hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              {loading ? "Creating..." : "Start Session"}
            </button>
            <button
              type="button"
              onClick={() => router.push("/")}
              className="px-4 py-2.5 text-slate-600 border border-slate-300 rounded-lg
                hover:bg-slate-50 transition-colors cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </form>
      </div>
    </AppShell>
  );
}
