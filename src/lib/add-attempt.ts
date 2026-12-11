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

function pending(): Attempt | null {
  const raw = sessionStorage.getItem(key);
  if (!raw) return null;
  const item: Attempt = JSON.parse(raw);
  if (item && item.expires > Date.now() && item.expires <= Date.now() + lifetime &&
      typeof item.userId === "string" && typeof item.listId === "string" &&
      ["search", "search_no_results", "form", "link", "pin"].includes(item.step)) return item;
  sessionStorage.removeItem(key);
  return null;
}

export function leaveAdd(path: string, emit: Emit = sendInteraction) {
  try {
    const item = pending();
    if (!item) return;
    const base = `/l/${item.listId}/add`;
    if (path === base || path.startsWith(base + "/")) return;
    sessionStorage.removeItem(key);
    emit({ userId: item.userId, listId: item.listId, type: "add_abandoned", last_step: item.step });
  } catch { /* No storage, no inferred abandonment. */ }
}

export function observeAdd(userId: string, listId: string, step: Step, entry: Entry, emit: Emit = sendInteraction) {
  try {
    const item = pending();
    if (item?.userId !== userId) sessionStorage.removeItem(key);
    else if (item.listId !== listId) leaveAdd("", emit);
    sessionStorage.setItem(key, JSON.stringify({ userId, listId, step, expires: Date.now() + lifetime }));
    if (item?.userId !== userId || item.listId !== listId) emit({ userId, listId, type: "add_opened", entry });
  } catch { /* The add flow works without browser storage. */ }
}

export function finishAdd(listId: string) {
  try {
    if (pending()?.listId === listId) sessionStorage.removeItem(key);
  } catch { /* Optional storage. */ }
}
