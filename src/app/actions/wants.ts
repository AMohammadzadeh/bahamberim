"use server";

import type { ActionResult } from "@/lib/action-result";
import { DomainError } from "@/lib/core/errors";
import { readMyWant, setWant, type WantRequest } from "@/lib/core/wants";
import type { WantCurrent, WantOutcome } from "@/lib/want-sync";
import { requireProtocol, withUser } from "./safe";

/**
 * Sets the signed-in member's own want to the explicit level in `request` (#239's command). Never revalidates:
 * the row must not move under the person's finger; the new order applies the next time the list loads.
 * A conflict is answered with the current state so the client can show it; nothing is replayed.
 */
export async function setWantAction(placeId: string, request: WantRequest, protocol?: number): Promise<ActionResult<WantOutcome>> {
  return withUser(async ({ db, user }) => {
    requireProtocol(protocol);
    try {
      const { revision } = await setWant(db, user.id, placeId, request);
      return { kind: "saved", revision } satisfies WantOutcome;
    } catch (error) {
      if (!(error instanceof DomainError) || error.code !== "conflict") throw error;
      return { kind: "stale", current: await current(db, user.id, placeId) } satisfies WantOutcome;
    }
  });
}

/** The member's own level and fresh tokens, for when a command's result is unknown. */
export async function readWantAction(placeId: string): Promise<ActionResult<WantCurrent>> {
  return withUser(({ db, user }) => current(db, user.id, placeId));
}

async function current(db: Parameters<typeof readMyWant>[0], userId: string, placeId: string): Promise<WantCurrent> {
  const s = await readMyWant(db, userId, placeId);
  return {
    usable: s.active && s.open,
    level: s.level,
    tokens: { membershipGeneration: s.membershipGeneration, placeGeneration: s.placeGeneration, revision: s.revision },
  };
}
