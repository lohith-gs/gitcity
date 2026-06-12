"use client";

import { useState } from "react";
import { useCityStore } from "@/store/cityStore";

/** Banner shown when the 500-file cap or commit-history window was applied. */
export default function Notices() {
  const city = useCityStore((s) => s.city);
  const [dismissed, setDismissed] = useState(false);

  if (!city || dismissed) return null;

  const messages: string[] = [];
  if (city.capped) {
    messages.push(
      `Large repo: showing the ${city.buildings.length} most active of ${city.totalFiles} files.`,
    );
  }
  if (city.truncatedHistory || city.detailedCommits < city.totalCommitsAnalyzed) {
    messages.push(
      `Heights based on the ${city.detailedCommits} most recent commits (of ${city.totalCommitsAnalyzed}${city.truncatedHistory ? "+" : ""}).`,
    );
  }
  if (messages.length === 0) return null;

  return (
    <div className="pointer-events-auto fixed left-1/2 top-4 z-30 flex max-w-[90vw] -translate-x-1/2 items-center gap-3 rounded-lg border border-amber-300/20 bg-amber-400/10 px-3 py-1.5 text-[11px] text-amber-200 backdrop-blur">
      <span>{messages.join(" ")}</span>
      <button
        onClick={() => setDismissed(true)}
        className="text-amber-200/60 hover:text-amber-100"
        aria-label="Dismiss notice"
      >
        ✕
      </button>
    </div>
  );
}
