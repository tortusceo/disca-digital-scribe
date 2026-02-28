"use client";

import { useState } from "react";
import AppShell from "@/components/AppShell";

export default function ExportPage() {
  const [format, setFormat] = useState<"csv" | "json">("json");
  const [downloading, setDownloading] = useState(false);

  async function handleExport() {
    setDownloading(true);
    try {
      const res = await fetch(`/api/export?format=${format}`);
      if (!res.ok) throw new Error("Export failed");

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `disca-export-${new Date().toISOString().split("T")[0]}.${format}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err) {
      alert(`Export failed: ${err}`);
    } finally {
      setDownloading(false);
    }
  }

  return (
    <AppShell>
      <div className="max-w-lg mx-auto space-y-6">
        <h1 className="text-xl font-bold text-slate-900">Export Data</h1>

        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <p className="text-sm text-slate-600">
            Export all session data including transcripts, diarised segments, and clinical notes.
            Audio files are stored in Supabase Storage and referenced by path in the export.
          </p>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-2">Export Format</label>
            <div className="flex gap-4">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="format"
                  value="json"
                  checked={format === "json"}
                  onChange={() => setFormat("json")}
                  className="text-blue-600"
                />
                <span className="text-sm text-slate-700">JSON</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="format"
                  value="csv"
                  checked={format === "csv"}
                  onChange={() => setFormat("csv")}
                  className="text-blue-600"
                />
                <span className="text-sm text-slate-700">CSV</span>
              </label>
            </div>
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-lg p-4">
            <h3 className="text-sm font-medium text-slate-700 mb-2">
              {format === "json" ? "JSON Export" : "CSV Export"} includes:
            </h3>
            <ul className="text-sm text-slate-600 space-y-1 list-disc list-inside">
              <li>Session metadata (GP ID, scenario, condition, status, duration)</li>
              <li>Raw transcripts</li>
              <li>Diarised segments with speaker labels and timestamps</li>
              <li>Generated clinical notes (Calgary-Cambridge)</li>
              <li>Audio file storage paths</li>
            </ul>
          </div>

          <button
            onClick={handleExport}
            disabled={downloading}
            className="w-full py-2.5 px-4 bg-blue-600 text-white font-medium rounded-lg
              hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
          >
            {downloading ? "Preparing export..." : `Download ${format.toUpperCase()}`}
          </button>
        </div>
      </div>
    </AppShell>
  );
}
