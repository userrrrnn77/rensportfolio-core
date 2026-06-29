import type { Request, Response } from "express";
import NodeCache from "node-cache";
import { env } from "../../config/env.js";
import { logger } from "../../utils/logger.js";

type GitHubRepo = { name: string; fork: boolean };
type GitHubContributor = { login: string; contributions: number };

type GitHubStatsResponse = {
  repos: number;
  commits: number;
  error?: true;
};

export const CACHE_KEY = "github-stats";
export const CACHE_TTL_SECONDS = 5 * 60; // 5 minutes — instance-local, no Redis needed

// In-memory, per serverless-instance cache. Good enough here: worst case
// is a handful of cold instances each doing one fetch, far better than
// every page load hitting GitHub's API directly.
const cache = new NodeCache({ stdTTL: CACHE_TTL_SECONDS });

const GITHUB_HEADERS = {
  Accept: "application/vnd.github+json",
  Authorization: `Bearer ${env.GITHUB_TOKEN}`,
};

async function fetchStatsFromGitHub(): Promise<GitHubStatsResponse> {
  const username = env.GITHUB_USERNAME;

  const reposRes = await fetch(
    `https://api.github.com/users/${username}/repos?per_page=100&type=owner`,
    { headers: GITHUB_HEADERS },
  );
  if (!reposRes.ok) throw new Error("repos fetch failed");

  const reposData = (await reposRes.json()) as GitHubRepo[];
  const ownRepos = reposData.filter((r) => !r.fork);

  const commitCounts = await Promise.all(
    ownRepos.map(async (repo) => {
      try {
        const contribRes = await fetch(
          `https://api.github.com/repos/${username}/${repo.name}/contributors?per_page=100&anon=false`,
          { headers: GITHUB_HEADERS },
        );
        if (!contribRes.ok) return 0;

        const contribs = (await contribRes.json()) as GitHubContributor[];
        const mine = contribs.find(
          (c) => c.login.toLowerCase() === username.toLowerCase(),
        );
        return mine?.contributions ?? 0;
      } catch {
        return 0;
      }
    }),
  );

  const totalCommits = commitCounts.reduce((a, b) => a + b, 0);

  return { repos: ownRepos.length, commits: totalCommits };
}

/**
 * Proxies GitHub's API so the personal access token never lives in the
 * frontend bundle. Mirrors the exact logic the frontend used to run
 * client-side (see hooks/useGitHubStats.ts) — same filtering, same
 * contributor-matching — just moved server-side with a short cache on
 * top so a burst of visitors doesn't immediately get rate-limited.
 */
export class GitHubStatsController {
  /** GET /api/github/stats */
  static async getStats(
    _req: Request,
    res: Response<GitHubStatsResponse>,
  ): Promise<void> {
    const cached = cache.get<GitHubStatsResponse>(CACHE_KEY);
    if (cached) {
      res.status(200).json(cached);
      return;
    }

    try {
      const stats = await fetchStatsFromGitHub();
      cache.set(CACHE_KEY, stats);
      res.status(200).json(stats);
    } catch (error) {
      logger.error(`[GitHubStats] Fetch failed: ${(error as Error).message}`);
      // Per spec: never throw to the client — reply with a shape the
      // frontend's loading/error state already expects.
      res.status(200).json({ repos: 0, commits: 0, error: true });
    }
  }
}
