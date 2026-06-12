import type {
  BuildingData,
  CityData,
  CommitSummary,
  Contributor,
  FileChangeStatus,
  FileCommit,
  RepoRef,
} from "@/types";

// All requests from the browser go through /api/gh/* (see app/api/gh/[...path]/route.ts)
// so an optional server-side GITHUB_TOKEN can raise the rate limit. Without a token
// GitHub allows 60 requests/hour, so every budget below adapts to what's left.

const MAX_COMMIT_PAGES = 10; // up to 1000 commits in the timeline
const MAX_DETAILED_COMMITS = 300; // per-commit file lists (1 request each)
const DETAIL_CONCURRENCY = 8;
const FILE_CAP = 500;

export class GitHubError extends Error {
  constructor(
    message: string,
    public status?: number,
  ) {
    super(message);
    this.name = "GitHubError";
  }
}

export function parseRepoUrl(input: string): RepoRef | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  // Accept https://github.com/owner/repo[.git][/...], github.com/owner/repo, owner/repo
  const match = trimmed.match(
    /^(?:https?:\/\/)?(?:www\.)?(?:github\.com[/:])?([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+?)(?:\.git)?(?:[/?#].*)?$/,
  );
  if (!match) return null;
  const [, owner, repo] = match;
  if (owner.includes(".com") || !repo) return null;
  return { owner, repo };
}

let rateLimitRemaining = Infinity;

async function gh<T>(path: string): Promise<T> {
  const res = await fetch(`/api/gh/${path}`);
  const remaining = res.headers.get("x-ratelimit-remaining");
  if (remaining !== null) rateLimitRemaining = parseInt(remaining, 10);
  if (!res.ok) {
    if (res.status === 403 || res.status === 429) {
      throw new GitHubError(
        "GitHub API rate limit reached. Try again in a bit, or add a GITHUB_TOKEN to .env.local for a 5000/hour limit.",
        res.status,
      );
    }
    if (res.status === 404) {
      throw new GitHubError("Repository not found (is it public?).", 404);
    }
    throw new GitHubError(`GitHub API error (${res.status}).`, res.status);
  }
  return res.json() as Promise<T>;
}

// ---- raw API shapes (only the fields we read) ----

interface ApiRepo {
  default_branch: string;
  stargazers_count: number;
  forks_count: number;
  description: string | null;
}

interface ApiCommitListItem {
  sha: string;
  commit: {
    message: string;
    author: { name: string; date: string } | null;
  };
  author: { login: string; avatar_url: string } | null;
}

interface ApiCommitDetail extends ApiCommitListItem {
  files?: Array<{
    filename: string;
    previous_filename?: string;
    status: FileChangeStatus;
  }>;
}

interface ApiTree {
  truncated: boolean;
  tree: Array<{ path: string; type: "blob" | "tree"; size?: number }>;
}

function toSummary(c: ApiCommitListItem): CommitSummary {
  return {
    sha: c.sha,
    message: c.commit.message.split("\n")[0].slice(0, 200),
    author: c.author?.login ?? c.commit.author?.name ?? "unknown",
    avatarUrl: c.author?.avatar_url,
    date: c.commit.author?.date ?? new Date().toISOString(),
  };
}

async function fetchRepo(ref: RepoRef): Promise<ApiRepo> {
  return gh<ApiRepo>(`repos/${ref.owner}/${ref.repo}`);
}

async function fetchTree(ref: RepoRef, branch: string): Promise<ApiTree> {
  return gh<ApiTree>(
    `repos/${ref.owner}/${ref.repo}/git/trees/${encodeURIComponent(branch)}?recursive=1`,
  );
}

/** Paginates the commit list, newest first, up to MAX_COMMIT_PAGES pages. */
async function fetchAllCommits(
  ref: RepoRef,
  onProgress: (msg: string) => void,
): Promise<{ commits: ApiCommitListItem[]; truncated: boolean }> {
  const commits: ApiCommitListItem[] = [];
  for (let page = 1; page <= MAX_COMMIT_PAGES; page++) {
    onProgress(`Fetching commit history (page ${page})…`);
    const batch = await gh<ApiCommitListItem[]>(
      `repos/${ref.owner}/${ref.repo}/commits?per_page=100&page=${page}`,
    );
    commits.push(...batch);
    if (batch.length < 100) return { commits, truncated: false };
  }
  return { commits, truncated: true };
}

/** Fetches per-commit file lists for as many commits as the rate limit allows. */
async function fetchCommitDetails(
  ref: RepoRef,
  shas: string[],
  onProgress: (msg: string) => void,
): Promise<ApiCommitDetail[]> {
  // Keep a safety margin of requests so the page never dies mid-load.
  const budget = Math.max(
    0,
    Math.min(shas.length, MAX_DETAILED_COMMITS, rateLimitRemaining - 10),
  );
  const targets = shas.slice(0, budget);
  const results: ApiCommitDetail[] = [];
  let index = 0;
  let done = 0;

  async function worker() {
    while (index < targets.length) {
      const sha = targets[index++];
      try {
        results.push(
          await gh<ApiCommitDetail>(`repos/${ref.owner}/${ref.repo}/commits/${sha}`),
        );
      } catch (err) {
        // A single failed commit detail shouldn't sink the whole city.
        if (err instanceof GitHubError && (err.status === 403 || err.status === 429)) {
          index = targets.length; // stop all workers, keep what we have
        }
      }
      done++;
      if (done % 10 === 0 || done === targets.length) {
        onProgress(`Analyzing commits (${done}/${targets.length})…`);
      }
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(DETAIL_CONCURRENCY, targets.length) }, worker),
  );
  return results;
}

function extOf(path: string): string {
  const name = path.split("/").pop() ?? path;
  const dot = name.lastIndexOf(".");
  return dot > 0 ? name.slice(dot + 1).toLowerCase() : "";
}

function dirOf(path: string): string {
  const slash = path.lastIndexOf("/");
  return slash === -1 ? "" : path.slice(0, slash);
}

/** Fetches everything and aggregates it into CityData. */
export async function fetchCityData(
  ref: RepoRef,
  onProgress: (msg: string) => void = () => {},
): Promise<CityData> {
  onProgress("Looking up repository…");
  const repo = await fetchRepo(ref);

  onProgress("Reading file tree…");
  const tree = await fetchTree(ref, repo.default_branch);
  const liveFiles = new Map<string, number>(); // path -> size in bytes
  for (const node of tree.tree) {
    if (node.type === "blob") liveFiles.set(node.path, node.size ?? 0);
  }

  const { commits, truncated } = await fetchAllCommits(ref, onProgress);
  if (commits.length === 0) {
    throw new GitHubError("This repository has no commits.");
  }

  // Newest first from the API; we analyze the most recent window in detail.
  const details = await fetchCommitDetails(
    ref,
    commits.map((c) => c.sha),
    onProgress,
  );
  onProgress("Building the city…");

  const detailBySha = new Map(details.map((d) => [d.sha, d]));
  // Chronological (oldest -> newest) for lifecycle tracking.
  const chronological = [...commits].reverse();

  interface FileAgg {
    loc: number;
    commitCount: number;
    first?: string;
    last?: string;
    contributors: Map<string, number>;
    deleted: boolean;
    deletionCommit?: CommitSummary;
    commits: FileCommit[];
  }
  const files = new Map<string, FileAgg>();

  const getAgg = (path: string): FileAgg => {
    let agg = files.get(path);
    if (!agg) {
      agg = {
        loc: Math.max(1, Math.round((liveFiles.get(path) ?? 1200) / 35)),
        commitCount: 0,
        contributors: new Map(),
        deleted: !liveFiles.has(path),
        commits: [],
      };
      files.set(path, agg);
    }
    return agg;
  };

  for (const commit of chronological) {
    const detail = detailBySha.get(commit.sha);
    if (!detail?.files) continue;
    const summary = toSummary(commit);
    for (const file of detail.files) {
      // Treat a rename as the old building being torn down and a new one rising.
      if (file.status === "renamed" && file.previous_filename) {
        const old = files.get(file.previous_filename);
        if (old && !liveFiles.has(file.previous_filename)) {
          old.deleted = true;
          old.deletionCommit = summary;
        }
      }
      const agg = getAgg(file.filename);
      agg.commitCount++;
      agg.first ??= summary.date;
      agg.last = summary.date;
      const by = agg.contributors.get(summary.author) ?? 0;
      agg.contributors.set(summary.author, by + 1);
      agg.commits.push({ ...summary, status: file.status });
      if (file.status === "removed") {
        agg.deleted = true;
        agg.deletionCommit = summary;
      } else {
        agg.deleted = !liveFiles.has(file.filename) ? agg.deleted : false;
        if (liveFiles.has(file.filename)) agg.deletionCommit = undefined;
      }
    }
  }

  // Files in the tree that never appeared in the detailed window still get a hut.
  const oldestKnownDate =
    chronological[0]?.commit.author?.date ?? new Date().toISOString();
  for (const [path] of liveFiles) {
    if (!files.has(path)) {
      const agg = getAgg(path);
      agg.commitCount = 1;
      agg.first = oldestKnownDate;
      agg.last = oldestKnownDate;
    }
  }

  // Drop paths recorded as deleted that actually still exist (e.g. re-added later).
  let buildings: BuildingData[] = [...files.entries()]
    .filter(([path, agg]) => liveFiles.has(path) || agg.deleted)
    .map(([path, agg]) => ({
      path,
      name: path.split("/").pop() ?? path,
      dir: dirOf(path),
      ext: extOf(path),
      loc: agg.loc,
      commitCount: Math.max(1, agg.commitCount),
      firstCommitDate: agg.first ?? oldestKnownDate,
      lastCommitDate: agg.last ?? oldestKnownDate,
      contributors: [...agg.contributors.entries()]
        .sort((a, b) => b[1] - a[1])
        .map(([login]) => login),
      deleted: agg.deleted && !liveFiles.has(path),
      deletionCommit: agg.deletionCommit,
      commits: agg.commits,
    }));

  const totalFiles = buildings.length;
  const capped = totalFiles > FILE_CAP;
  if (capped) {
    buildings = buildings
      .sort(
        (a, b) =>
          b.commitCount - a.commitCount ||
          b.loc - a.loc ||
          a.path.localeCompare(b.path),
      )
      .slice(0, FILE_CAP);
  }

  const contributorTotals = new Map<string, Contributor>();
  for (const commit of commits) {
    const summary = toSummary(commit);
    const existing = contributorTotals.get(summary.author);
    if (existing) existing.commits++;
    else
      contributorTotals.set(summary.author, {
        login: summary.author,
        avatarUrl: summary.avatarUrl,
        commits: 1,
      });
  }

  const dates = commits
    .map((c) => c.commit.author?.date)
    .filter((d): d is string => !!d)
    .sort();

  return {
    owner: ref.owner,
    repo: ref.repo,
    defaultBranch: repo.default_branch,
    stars: repo.stargazers_count,
    forks: repo.forks_count,
    description: repo.description ?? undefined,
    buildings,
    contributors: [...contributorTotals.values()].sort(
      (a, b) => b.commits - a.commits,
    ),
    totalCommitsAnalyzed: commits.length,
    detailedCommits: details.length,
    minDate: dates[0],
    maxDate: dates[dates.length - 1],
    totalFiles,
    capped,
    truncatedHistory: truncated,
  };
}

/** Lazy per-file history, fetched when a building is clicked (1 request). */
export async function fetchFileHistory(
  ref: RepoRef,
  path: string,
): Promise<CommitSummary[]> {
  const commits = await gh<ApiCommitListItem[]>(
    `repos/${ref.owner}/${ref.repo}/commits?per_page=100&path=${encodeURIComponent(path)}`,
  );
  return commits.map(toSummary);
}
