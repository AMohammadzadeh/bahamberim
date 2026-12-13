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
  const pending = new Map<symbol, { reference: string; key: string; expires: number; until: number }>();
  let timer: NodeJS.Timeout | undefined;

  function verified(reference: string) {
    try { return visible(reference) === true; } catch { return false; }
  }

  function forget(key: string) {
    examples.delete(key);
    for (const [id, row] of pending) if (row.key === key) pending.delete(id);
  }

  function sweep() {
    clearTimeout(timer);
    let next = Date.now() + 3_600_000;
    for (const [key, row] of examples) {
      if (row.expires <= Date.now() || !verified(row.reference)) forget(key);
      else next = Math.min(next, row.expires);
    }
    for (const [id, row] of pending) {
      if (row.until <= Date.now() || !verified(row.reference)) pending.delete(id);
      else next = Math.min(next, row.until);
    }
    // A single 30-day Node timer would overflow its signed 32-bit delay.
    if (examples.size || pending.size) timer = setTimeout(sweep, Math.max(1, next - Date.now())).unref();
  }

  // Session handles contain only an opaque token, never the media reference.
  function handle(id: symbol) {
    const submit = (reason: Reason) => {
      const row = pending.get(id);
      if (!row) return;
      pending.delete(id);
      const { key, reference, expires, until } = row;
      if (until > Date.now() && verified(reference)) {
        const existing = examples.get(key);
        if (existing) existing.expires = Math.min(existing.expires, expires);
        else if (examples.size < 256) examples.set(key, { reference, reason, version: ruleVersion, expires });
      }
      sweep();
    };
    return Object.assign(submit, { cancel() { pending.delete(id); sweep(); } });
  }

  return {
    candidate(url: string, shared: number) {
      const match = /^https:\/\/(?:www\.)?instagram\.com\/(p|reel)\/([\w-]{1,64})\/?(?:[?#].*)?$/.exec(url);
      const expires = shared + lifetime;
      if (!match || !Number.isSafeInteger(shared) || shared > Date.now() || expires <= Date.now()) return;
      const key = match[2];
      const reference = "https://www.instagram.com/" + match[1] + "/" + key + "/";
      if (pending.size >= 256 || !verified(reference)) return;
      const existing = examples.get(key);
      if (existing && existing.expires <= expires) return;
      const id = Symbol();
      pending.set(id, { key, reference, expires, until: Math.min(expires, Date.now() + 300_000) });
      sweep();
      return handle(id);
    },
    read(reviewer: string) {
      if (!authorized(reviewer)) return [];
      sweep();
      return Array.from(examples.values(), row => ({ ...row }));
    },
    remove(reviewer: string, reference: string) {
      if (!authorized(reviewer)) return;
      for (const [key, row] of examples) if (row.reference === reference) forget(key);
      for (const row of pending.values()) if (row.reference === reference) forget(row.key);
      sweep();
    },
  };
}

// #288: BoxAPI's shared attachment has neither public-visibility evidence nor a
// reviewer identity. Do not retain references until both adapters are available.
export const privateReviews = reviewQueue({ visible: () => false, authorized: () => false });
