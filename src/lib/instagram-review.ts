import { ruleVersion } from "./instagram-outcomes";

type Reason = "miss" | "mismatch";
type Example = { reference: string; version: number; reason: Reason; expires: number };
type Policy = {
  // Trusted, current server evidence only. A permalink or recipient access is insufficient.
  visible: (reference: string) => boolean;
  authorized: (reviewer: string) => boolean;
};
const lifetime = 30 * 86_400_000;

export function reviewQueue({ visible, authorized }: Policy) {
  // Private to the single worker. A restart is an early deletion.
  const examples = new Map<string, Example>();
  let timer: NodeJS.Timeout | undefined;

  function verified(reference: string) {
    try { return visible(reference) === true; } catch { return false; }
  }

  function sweep() {
    clearTimeout(timer);
    let next = Date.now() + 3_600_000;
    for (const [key, row] of examples) {
      if (row.expires <= Date.now() || !verified(row.reference)) examples.delete(key);
      else next = Math.min(next, row.expires);
    }
    // A single 30-day Node timer would overflow its signed 32-bit delay.
    if (examples.size) timer = setTimeout(sweep, Math.max(1, next - Date.now())).unref();
  }

  return {
    candidate(url: string, shared: number) {
      const match = /^https:\/\/(?:www\.)?instagram\.com\/(p|reel)\/([\w-]{1,64})\/?(?:[?#].*)?$/.exec(url);
      const expires = shared + lifetime;
      if (!match || !Number.isSafeInteger(shared) || shared > Date.now() || expires <= Date.now()) return;
      const key = match[2];
      const reference = "https://www.instagram.com/" + match[1] + "/" + key + "/";
      if (!verified(reference)) return;
      return (reason: Reason) => {
        if (examples.size >= 256 || examples.has(key) || expires <= Date.now() || !verified(reference)) return;
        examples.set(key, { reference, reason, version: ruleVersion, expires });
        sweep();
      };
    },
    read(reviewer: string) {
      if (!authorized(reviewer)) return [];
      sweep();
      return Array.from(examples.values(), row => ({ ...row }));
    },
    remove(reviewer: string, reference: string) {
      if (!authorized(reviewer)) return;
      for (const [key, row] of examples) if (row.reference === reference) examples.delete(key);
      sweep();
    },
  };
}

// #288: BoxAPI's shared attachment has neither public-visibility evidence nor a
// reviewer identity. Do not retain references until both adapters are available.
export const privateReviews = reviewQueue({ visible: () => false, authorized: () => false });
