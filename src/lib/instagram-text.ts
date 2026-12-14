export const clean = (v: string) =>
  (typeof v === "string" ? v : "")
    .slice(0, 4096)
    .normalize("NFKC")
    .replace(/(?:https?:\/\/|www\.)\S+|@[\w.]+/giu, "\n")
    .replace(/ك/g, "ک")
    .replace(/[يى]/g, "ی")
    .replace(/[\u064B-\u065F\u0670\u0640\u200E\u200F\u2066-\u2069]/g, "")
    .replace(/[_\u200c]/gu, " ")
    .replace(/[ \t]+/g, " ")
    .trim();
