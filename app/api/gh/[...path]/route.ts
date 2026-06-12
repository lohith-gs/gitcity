import { NextRequest, NextResponse } from "next/server";

// Read-only proxy to api.github.com. Keeps an optional GITHUB_TOKEN server-side
// (5000 req/hour instead of 60) and caches responses briefly so revisiting a
// city URL doesn't re-spend the rate limit.

const ALLOWED = /^repos\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+(\/|$)/;

export async function GET(
  request: NextRequest,
  { params }: { params: { path: string[] } },
) {
  const path = params.path.join("/");
  if (!ALLOWED.test(path)) {
    return NextResponse.json({ message: "Unsupported path" }, { status: 400 });
  }

  const url = new URL(`https://api.github.com/${path}`);
  request.nextUrl.searchParams.forEach((value, key) => {
    url.searchParams.set(key, value);
  });

  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
    "User-Agent": "gitcity",
  };
  if (process.env.GITHUB_TOKEN) {
    headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  }

  const upstream = await fetch(url, {
    headers,
    next: { revalidate: 300 },
  });

  const body = await upstream.text();
  return new NextResponse(body, {
    status: upstream.status,
    headers: {
      "Content-Type": "application/json",
      "x-ratelimit-remaining":
        upstream.headers.get("x-ratelimit-remaining") ?? "",
    },
  });
}
