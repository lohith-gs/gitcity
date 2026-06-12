"use client";

import Link from "next/link";
import { useCityStore } from "@/store/cityStore";

export default function TopBar({ owner, repo }: { owner: string; repo: string }) {
  const city = useCityStore((s) => s.city);
  const contributorFilter = useCityStore((s) => s.contributorFilter);
  const setContributorFilter = useCityStore((s) => s.setContributorFilter);

  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-30 flex items-start justify-between p-4">
      <div className="pointer-events-auto flex items-center gap-2.5 rounded-xl border border-white/10 bg-panel px-4 py-2.5 shadow-lg backdrop-blur">
        <Link href="/" className="flex items-center gap-2.5">
          <span className="text-lg">🏙️</span>
          <span className="font-mono text-sm font-bold tracking-tight text-white">
            GitCity
          </span>
        </Link>
        <span className="text-white/30">/</span>
        <a
          href={`https://github.com/${owner}/${repo}`}
          target="_blank"
          rel="noreferrer"
          className="font-mono text-sm text-sky-300 hover:underline"
        >
          {owner}/{repo}
        </a>
      </div>

      {city && city.contributors.length > 0 && (
        <div className="pointer-events-auto w-64 rounded-xl border border-white/10 bg-panel px-4 py-2 shadow-lg backdrop-blur">
          <label className="flex items-center gap-2 text-xs text-white/70">
            <span className="shrink-0">Contributor</span>
            <select
              value={contributorFilter ?? ""}
              onChange={(e) => setContributorFilter(e.target.value || null)}
              className="min-w-0 flex-1 rounded-md border border-white/10 bg-night px-2 py-1 font-mono text-xs text-white outline-none focus:border-sky-400"
            >
              <option value="">All ({city.contributors.length})</option>
              {city.contributors.slice(0, 50).map((c) => (
                <option key={c.login} value={c.login}>
                  {c.login} ({c.commits})
                </option>
              ))}
            </select>
          </label>
        </div>
      )}
    </div>
  );
}
