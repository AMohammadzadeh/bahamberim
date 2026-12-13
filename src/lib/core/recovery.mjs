// Shared by the Next.js server and the standalone Node operator tool.
import { createHash } from "node:crypto";
import { z } from "zod";

export const emailSchema = z.string().trim().toLowerCase().pipe(z.email());

/** @param {string} key @param {string} normalizedEmail */
export function recoveryDigest(key, normalizedEmail) {
  return createHash("sha256").update(key + ":" + normalizedEmail).digest("hex");
}
