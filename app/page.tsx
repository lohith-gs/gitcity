"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { parseRepoUrl } from "@/lib/github";
import CreatorCredit from "@/components/UI/CreatorCredit";

const EXAMPLES = [
  "vercel/swr",
  "pmndrs/zustand",
  "facebook/react",
];

export default function LandingPage() {
  const router = useRouter();
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [navigating, setNavigating] = useState(false);

  function go(input: string) {
    const ref = parseRepoUrl(input);
    if (!ref) {
      setError("That doesn't look like a GitHub repo. Try https://github.com/facebook/react");
      return;
    }
    setNavigating(true);
    router.push(`/${ref.owner}/${ref.repo}`);
  }

  return (
    <main className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-night px-6">
      {/* low poly skyline backdrop */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 bottom-0 h-64 opacity-30"
        style={{
          background:
            "linear-gradient(to top, rgba(79,143,247,0.25), transparent), repeating-linear-gradient(90deg, transparent 0 38px, rgba(139,92,246,0.35) 38px 70px, transparent 70px 92px, rgba(79,143,247,0.3) 92px 130px)",
          clipPath:
            "polygon(0 100%, 0 55%, 6% 55%, 6% 30%, 12% 30%, 12% 60%, 19% 60%, 19% 18%, 26% 18%, 26% 48%, 33% 48%, 33% 35%, 40% 35%, 40% 65%, 47% 65%, 47% 8%, 54% 8%, 54% 42%, 61% 42%, 61% 28%, 68% 28%, 68% 58%, 75% 58%, 75% 22%, 82% 22%, 82% 50%, 89% 50%, 89% 38%, 95% 38%, 95% 62%, 100% 62%, 100% 100%)",
        }}
      />

      <div className="relative z-10 w-full max-w-xl text-center">
        <h1 className="font-mono text-5xl font-bold tracking-tight">
          🏙️ Git<span className="text-sky-400">City</span>
        </h1>
        <p className="mt-4 text-balance text-white/60">
          Paste any public GitHub repo and watch it rise as a living low poly 3D
          city. Files become buildings, commits make them grow, deleted files
          leave ruins.
        </p>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            go(value);
          }}
          className="mt-8 flex gap-2"
        >
          <input
            autoFocus
            value={value}
            onChange={(e) => {
              setValue(e.target.value);
              setError(null);
            }}
            placeholder="https://github.com/facebook/react"
            className="min-w-0 flex-1 rounded-xl border border-white/15 bg-white/5 px-4 py-3 font-mono text-sm text-white placeholder-white/30 outline-none transition focus:border-sky-400"
            spellCheck={false}
          />
          <button
            type="submit"
            disabled={navigating}
            className="rounded-xl bg-sky-500 px-5 py-3 text-sm font-semibold text-white transition hover:bg-sky-400 disabled:opacity-50"
          >
            {navigating ? "Building…" : "Build city"}
          </button>
        </form>
        {error && <p className="mt-3 text-sm text-red-400">{error}</p>}

        <div className="mt-6 flex items-center justify-center gap-2 text-xs text-white/40">
          <span>try:</span>
          {EXAMPLES.map((example) => (
            <button
              key={example}
              onClick={() => go(example)}
              className="rounded-full border border-white/10 px-3 py-1 font-mono text-white/60 transition hover:border-sky-400 hover:text-sky-300"
            >
              {example}
            </button>
          ))}
        </div>
      </div>

      <footer className="absolute bottom-6 right-6 z-10">
        <CreatorCredit variant="footer" align="end" />
      </footer>
    </main>
  );
}
