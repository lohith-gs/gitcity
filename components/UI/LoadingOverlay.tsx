"use client";

import Link from "next/link";
import { useCityStore } from "@/store/cityStore";

export default function LoadingOverlay() {
  const status = useCityStore((s) => s.status);
  const progress = useCityStore((s) => s.progress);
  const error = useCityStore((s) => s.error);

  if (status === "ready") return null;

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 bg-night">
      <div className="text-4xl">🏙️</div>
      {status === "error" ? (
        <>
          <p className="max-w-md px-6 text-center text-sm text-red-400">{error}</p>
          <Link
            href="/"
            className="rounded-lg border border-white/15 px-4 py-2 text-sm text-white/80 hover:bg-white/10"
          >
            ← Try another repo
          </Link>
        </>
      ) : (
        <>
          <div className="h-1 w-56 overflow-hidden rounded-full bg-white/10">
            <div className="h-full w-1/3 animate-[loading_1.2s_ease-in-out_infinite] rounded-full bg-sky-400" />
          </div>
          <p className="font-mono text-xs text-white/60">
            {progress || "Surveying the land…"}
          </p>
        </>
      )}
    </div>
  );
}
