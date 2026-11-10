import { type ListMember, listMembers } from "./core/lists";
import { type WantSummary, listWantTokens } from "./core/wants";
import type { Db } from "./db/types";
import { type PersonScale, homeScale, listColours, orderWanters, stripOrder } from "./people";
import type { Level, WantCurrent } from "./want-sync";

export interface StripMember {
  userId: string;
  name: string | null;
  scale: PersonScale;
  isMe: boolean;
}

export interface ShownOther {
  userId: string;
  name: string | null;
  level: "ordinary" | "strong";
  scale: PersonScale;
}

/** What a list or place screen needs to draw seats: members in strip order, whether wants are on, tokens. */
export async function loadWantsView(db: Db, actorId: string, listId: string) {
  const [members, tokens] = await Promise.all([listMembers(db, actorId, listId), listWantTokens(db, actorId, listId)]);
  const ordered = stripOrder(members);
  // One assignment per list, used for every seat on it: header, rows, details, added-by, pick-one.
  const colours = listColours(ordered);
  /** A member's colour in this list; someone no longer a member (an old adder) keeps their home colour. */
  const colourOf = (userId: string): PersonScale => colours.get(userId) ?? homeScale(userId);
  const strip: StripMember[] = ordered.map((m: ListMember) => ({
    userId: m.userId,
    name: m.name,
    scale: colourOf(m.userId),
    isMe: m.userId === actorId,
  }));
  const me = strip.find((m) => m.isMe)!;
  const stripIds = strip.map((m) => m.userId);

  return {
    /** wants are activated (#240 cutover). Off: no seats, no accent pins, no cue. */
    active: tokens.active,
    strip,
    me,
    memberCount: strip.length,
    colourOf,

    myLevel(want: WantSummary): Level {
      return want.members.find((m) => m.userId === actorId)?.level ?? "none";
    },

    /** Other members who want the place: the adder first, then the strip's order. */
    others(want: WantSummary, adderId: string | null): ShownOther[] {
      const rest = want.members.filter((m) => m.userId !== actorId);
      return orderWanters(rest, adderId, stripIds).map((m) => ({ ...m, scale: colourOf(m.userId) }));
    },

    /** The seat's starting state and the tokens for its first command; null when the seat cannot be shown. */
    current(placeId: string, status: string, want: WantSummary): WantCurrent | null {
      const t = tokens.places.get(placeId);
      if (!tokens.active || status !== "todo" || !t) return null;
      return {
        usable: true,
        level: want.members.find((m) => m.userId === actorId)?.level ?? "none",
        tokens: { membershipGeneration: tokens.membershipGeneration, placeGeneration: t.placeGeneration, revision: t.revision },
      };
    },

    /** The accent pin: every member wants it; on a one-member list, «حتماً بریم». */
    accent(want: WantSummary): boolean {
      if (!tokens.active) return false;
      return strip.length >= 2 ? want.everyone : want.score >= 2;
    },
  };
}

export type WantsView = Awaited<ReturnType<typeof loadWantsView>>;
