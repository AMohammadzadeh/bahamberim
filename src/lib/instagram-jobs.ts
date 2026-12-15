import { after } from "next/server";
import { enrichShare, matchVenue, type deliver } from "./core/inbox";
import type { Db } from "./db/types";
import { getPlaceSearch } from "./search-provider";
import { publicPost } from "./instagram-public";
import { logger } from "./logger";

function trialToken() {
  const token = process.env.BOXAPI_DATA_TOKEN?.trim();
  return process.env.BOXAPI_DATA_TRIAL === "1" && token && token !== process.env.BOXAPI_WEBHOOK_SECRET?.trim()
    ? token
    : null;
}

export const trialEnabled = () => !!trialToken();

// Serialize trial claims in the pilot process so simultaneous deliveries
// don't all check the same last credit. The provider owns the hard limit.
let tail = Promise.resolve();
export function scheduleImports(db: Db, rows: Awaited<ReturnType<typeof deliver>>) {
  const token = trialToken();
  const jobs = rows.filter((row) => row.query || (row.url && token));
  if (!jobs.length) return;
  after(async () => {
    const provider = getPlaceSearch();
    for (const job of jobs) {
      try {
        if (job.url && token) {
          const task = tail.then(() =>
            enrichShare(db, provider, job, (url, active) => publicPost(url, token, fetch, active)),
          );
          tail = task.catch(() => {});
          await task;
        } else {
          await matchVenue(db, provider, job);
        }
      } catch {
        logger.warn("Inbox search deferred to manual selection");
      }
    }
  });
}
