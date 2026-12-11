import type { Interaction } from "./product-event";

type Step = Extract<Interaction, { type: "add_abandoned" }>["last_step"];
type Entry = Extract<Interaction, { type: "add_opened" }>["entry"];
type Emit = (event: Interaction) => void;
const key = "bahamberim:add-attempt";
const lifetime = 30 * 60_000;
type Attempt = { userId: string; listId: string; step: Step; expires: number };

export const sendInteraction: Emit = (event) => {
  void fetch("/api/product-events/interaction", {
    method: "POST", referrerPolicy: "origin", headers: { "Content-Type": "application/json" },
    body: JSON.stringify(event), keepalive: true,
  }).catch(() => {});
};

// Live state must not be copied by window.open. Transfer it only while
// leaving the document, then consume the checkpoint on the next page.
const live = new WeakMap<Storage, Attempt>();

export function checkpointAdd() {
  try {
    const item = pending();
    if (item) sessionStorage.setItem(key, JSON.stringify(item));
    live.delete(sessionStorage);
  } catch { /* Missing follow-up stays unknown. */ }
}

function pending(): Attempt | null {
  const raw = sessionStorage.getItem(key);
  if (raw) sessionStorage.removeItem(key);
  const item: Attempt | undefined = raw ? JSON.parse(raw) : live.get(sessionStorage);
  if (item && item.expires > Date.now() && item.expires <= Date.now() + lifetime &&
      typeof item.userId === "string" && typeof item.listId === "string" &&
      ["search", "search_no_results", "form", "link", "pin"].includes(item.step)) {
    live.set(sessionStorage, item);
    return item;
  }
  live.delete(sessionStorage);
  return null;
}

export function leaveAdd(path: string, emit: Emit = sendInteraction) {
  try {
    const item = pending();
    if (!item) return;
    const base = `/l/${item.listId}/add`;
    if (path === base || path.startsWith(base + "/")) return;
    live.delete(sessionStorage);
    emit({ userId: item.userId, listId: item.listId, type: "add_abandoned", last_step: item.step });
  } catch { /* No storage, no inferred abandonment. */ }
}

export function observeAdd(userId: string, listId: string, step: Step, entry: Entry, emit: Emit = sendInteraction) {
  try {
    const item = pending();
    if (item?.userId !== userId) live.delete(sessionStorage);
    else if (item.listId !== listId) leaveAdd("", emit);
    live.set(sessionStorage, { userId, listId, step, expires: Date.now() + lifetime });
    if (item?.userId !== userId || item.listId !== listId) emit({ userId, listId, type: "add_opened", entry });
  } catch { /* The add flow works without browser storage. */ }
}

export function finishAdd(listId: string) {
  try {
    if (pending()?.listId === listId) live.delete(sessionStorage);
  } catch { /* Optional storage. */ }
}
