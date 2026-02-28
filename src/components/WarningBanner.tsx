"use client";

import { useState } from "react";

/**
 * Persistent research warning banner displayed on all authenticated pages.
 * Dismissible per-session but reappears on page reload for safety.
 */
export default function WarningBanner() {
  const [dismissed, setDismissed] = useState(false);

  if (dismissed) return null;

  return (
    <div className="bg-amber-50 border-b border-amber-200 px-4 py-3">
      <div className="max-w-5xl mx-auto flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="text-amber-600 text-xl flex-shrink-0" aria-hidden="true">
            ⚠
          </span>
          <p className="text-sm text-amber-800">
            <strong>Research Tool Only.</strong> This application is part of the DiSCa research study.
            Do not enter real patient data. All recordings are stored for research purposes.
          </p>
        </div>
        <button
          onClick={() => setDismissed(true)}
          className="text-amber-600 hover:text-amber-800 text-sm font-medium flex-shrink-0 cursor-pointer"
          aria-label="Dismiss warning"
        >
          Dismiss
        </button>
      </div>
    </div>
  );
}
