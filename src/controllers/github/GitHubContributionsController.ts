
import { Request, Response } from "express";
import NodeCache from "node-cache";
import { env } from "../../config/env.js";
import { logger } from "../../utils/logger.js";
import { CACHE_TTL_SECONDS } from "./GitHubStatsController.js";

const GRAPHQL_QUERY = `
  query($username: String!, $from: DateTime!, $to: DateTime!) {
    user(login: $username) {
      contributionsCollection(from: $from, to: $to) {
        contributionCalendar {
          totalContributions
          weeks {
            contributionDays {
              date
              contributionCount
            }
          }
        }
      }
    }
  }
`;

const contribCache = new NodeCache({ stdTTL: CACHE_TTL_SECONDS });

export class GitHubContributionsController {
  static async getContributions(req: Request, res: Response): Promise<void> {
    const year = (req.query.year ?? new Date().getFullYear()).toString();
    const cacheKey = `github-contributions-${year}`;

    const cached = contribCache.get(cacheKey);
    if (cached) {
      res.status(200).json(cached);
      return;
    }

    try {
      const from = `${year}-01-01T00:00:00Z`;
      const to = `${year}-12-31T23:59:59Z`;

      const gqlRes = await fetch("https://api.github.com/graphql", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${env.GITHUB_TOKEN}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          query: GRAPHQL_QUERY,
          variables: { username: env.GITHUB_USERNAME, from, to },
        }),
      });

      const data: any = await gqlRes.json();

      // Guard kalau GitHub balik error (token expired, dsb)
      if (data.errors) throw new Error(data.errors[0].message);

      const calendar =
        data.data.user.contributionsCollection.contributionCalendar;
      contribCache.set(cacheKey, calendar);
      res.status(200).json(calendar);
    } catch (error) {
      logger.error(
        `[GitHubContributions] Fetch failed: ${(error as Error).message}`,
      );
      res.status(200).json({ totalContributions: 0, weeks: [], error: true });
    }
  }
}
