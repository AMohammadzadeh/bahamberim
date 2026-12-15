import { after } from "next/server";
import { enrichShare, matchVenue } from "./core/inbox";
import type { Db } from "./db/types";
import { getPlaceSearch } from "./search-provider";
import type { CategoryHint } from "./inbox-ranking";
import { instagramPreview } from "./instagram-public";
import { logger } from "./logger";

export const previewsEnabled = () => process.env.INSTAGRAM_PUBLIC_PREVIEWS === "1";
type Job = { owner: string; id: string; query: string; url: string | null; categoryHint?: CategoryHint };
export function scheduleImports(db: Db, rows: Job[]) {
  const jobs = rows.filter((row) => row.query || (row.url && previewsEnabled()));
  if (!jobs.length) return;
  after(async () => {
    const provider = getPlaceSearch();
    // Bound fan-out even on a batch of large attachments.
    async function worker() {
      for (let job = jobs.shift(); job; job = jobs.shift()) {
        try {
          if (job.url && previewsEnabled()) await enrichShare(db, provider, job, instagramPreview);
          else await matchVenue(db, provider, { ...job, categoryHint: job.categoryHint ?? null });
        } catch {
          logger.warn("Inbox search deferred to manual selection");
        }
      }
    }
    await Promise.all([worker(), worker()]);
  });
}
