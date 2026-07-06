import type { Extractor, MetricReading } from "./types.js";
import type { Metric } from "../config/schema.js";
import type { Cookie } from "../cookies/types.js";
import { getCookieHeader, getCookieValue } from "../cookies/index.js";
import { fetchWithRetry } from "../net/fetch-with-retry.js";

/**
 * Cookie-based session request against LinkedIn's internal Voyager API.
 * LinkedIn is the most aggressive platform about detecting/rate-limiting
 * automation — treat this as best-effort, poll least frequently of all
 * extractors, and don't be surprised if it needs pausing. See docs/PLAN.md.
 */
export class LinkedinExtractor implements Extractor {
  platform = "linkedin" as const;

  constructor(private cookies: Cookie[]) {}

  async fetch(publicIdentifier: string, metrics: Metric[]): Promise<MetricReading[]> {
    const csrfToken = getCookieValue(this.cookies, "JSESSIONID")?.replace(/"/g, "");
    if (!csrfToken) {
      throw new Error("Missing JSESSIONID cookie for linkedin.com — log in to LinkedIn in Firefox first.");
    }

    const res = await fetchWithRetry(
      `https://www.linkedin.com/voyager/api/identity/profiles/${encodeURIComponent(publicIdentifier)}/networkinfo`,
      {
        headers: {
          cookie: getCookieHeader(this.cookies),
          "csrf-token": csrfToken,
          "x-restli-protocol-version": "2.0.0",
          "user-agent": "Mozilla/5.0",
        },
      }
    );
    if (!res.ok) {
      throw new Error(
        `LinkedIn lookup failed for ${publicIdentifier}: ${res.status} ${res.statusText} (cookies may be expired or LinkedIn flagged the request)`
      );
    }

    const json = (await res.json()) as { followersCount?: number };
    if (typeof json.followersCount !== "number") {
      throw new Error(`LinkedIn returned no network info for ${publicIdentifier} (cookies may be expired)`);
    }

    const readings: MetricReading[] = [];
    if (metrics.includes("followers")) {
      readings.push({ metric: "followers", value: json.followersCount });
    }
    return readings;
  }
}
