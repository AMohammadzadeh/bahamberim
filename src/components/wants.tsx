"use client";

import { type ReactNode, createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { readWantAction, setWantAction } from "@/app/actions/wants";
import { type OtherWant, type PersonScale, agreementMessage, detailsLine, initialOf } from "@/lib/people";
import {
  FAILED_MESSAGE,
  type Level,
  PlaceWantSync,
  STALE_MESSAGE,
  UNKNOWN_MESSAGE,
  type WantCurrent,
  type WantSnapshot,
  nextLevel,
} from "@/lib/want-sync";
import { WRITE_PROTOCOL } from "@/lib/write-protocol";
import { IconClose } from "./icons";
import { CountSeat, EmptySeat, Seat, type SeatSize } from "./seat";
import { useToast } from "./toast";
import { cx } from "./ui";

export interface WantsBoot {
  listId: string;
  memberCount: number;
  me: { name: string | null; scale: PersonScale };
  /** the places whose seat can be used now (wants on, place still to do), with the actor's level and tokens */
  places: Record<string, WantCurrent>;
  /**
   * Place ids, in display order, that show your empty seat, when this member has no want anywhere on the list:
   * the first one gets the one-time cue. Empty when the cue does not apply.
   */
  cueOrder: string[];
  /** px between the toast's normal place and the screen's bottom bar */
  lift: number;
}

interface WantsApi {
  memberCount: number;
  me: WantsBoot["me"];
  cueId: string | null;
  snapshot(placeId: string): WantSnapshot | undefined;
  choose(placeId: string, othersWanting: number, level?: Level): void;
}

const WantsContext = createContext<WantsApi | null>(null);

const transport = {
  send: (placeId: string, command: Parameters<typeof setWantAction>[1]) => setWantAction(placeId, command, WRITE_PROTOCOL),
  read: (placeId: string) => readWantAction(placeId),
};

function vibrate(level: Level) {
  try {
    navigator.vibrate?.(level === "strong" ? [10, 60, 10] : 8);
  } catch {
    // optional: nothing depends on it
  }
}

/** Holds each place's seat for one screen, sends the explicit level of every tap (want-sync), shows the brief cues. */
export function WantsProvider({ boot, children }: { boot: WantsBoot; children: ReactNode }) {
  const toast = useToast();
  const [snaps, setSnaps] = useState<Record<string, WantSnapshot>>(() =>
    Object.fromEntries(Object.entries(boot.places).map(([id, c]) => [id, { level: c.level, usable: c.usable, busy: false }])),
  );
  const syncs = useRef(new Map<string, PlaceWantSync>());
  const [cueId, setCueId] = useState<string | null>(null);

  const syncFor = useCallback(
    (placeId: string) => {
      let sync = syncs.current.get(placeId);
      const initial = boot.places[placeId];
      if (!sync && initial) {
        sync = new PlaceWantSync(placeId, initial, transport, (snapshot, notice) => {
          setSnaps((prev) => ({ ...prev, [placeId]: snapshot }));
          if (!notice) return;
          const message = notice.kind === "stale" ? STALE_MESSAGE : notice.kind === "unknown" ? UNKNOWN_MESSAGE : notice.message || FAILED_MESSAGE;
          toast(message, { lift: boot.lift });
        });
        syncs.current.set(placeId, sync);
      }
      return sync;
    },
    [boot.places, boot.lift, toast],
  );

  const choose = useCallback(
    (placeId: string, othersWanting: number, forced?: Level) => {
      const sync = syncFor(placeId);
      if (!sync) return;
      const before = sync.snapshot().level;
      const after = forced ?? nextLevel(before);
      if (after === before || !sync.choose(after)) return;
      setCueId(null);
      vibrate(after);
      const message = agreementMessage(boot.memberCount, othersWanting, before, after);
      if (message) toast(message, { duration: 2600, lift: boot.lift });
    },
    [boot.memberCount, boot.lift, syncFor, toast],
  );

  // Once per list and device. Reduced motion suppresses the animation in CSS, not the guidance.
  useEffect(() => {
    const first = boot.cueOrder[0];
    if (!first) return;
    const key = `bahamberim:want-cue:${boot.listId}`;
    try {
      if (localStorage.getItem(key)) return;
      localStorage.setItem(key, "1");
    } catch {
      return; // no storage, no way to remember: skip the cue rather than repeat it
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- browser-only decision, made once after hydration
    setCueId(first);
  }, [boot.cueOrder, boot.listId]);

  const api: WantsApi = {
    memberCount: boot.memberCount,
    me: boot.me,
    cueId,
    snapshot: (placeId) => snaps[placeId],
    choose,
  };
  const showHint = cueId && boot.cueOrder.includes(cueId) && snaps[cueId]?.usable && snaps[cueId].level === "none";
  return (
    <WantsContext.Provider value={api}>
      {showHint ? (
        <div className="mt-1 flex min-h-11 items-center gap-2 rounded-xl bg-fill ps-3">
          <p className="flex-1 py-1 text-[15px] leading-6">دوست داری بری؟ روی دایرهٔ خط‌چین بزن.</p>
          <button
            type="button"
            aria-label="بستن راهنما"
            className="grid size-11 shrink-0 place-items-center rounded-[10px] active:bg-line"
            onClick={() => setCueId(null)}
          >
            <IconClose size={16} />
          </button>
        </div>
      ) : null}
      {children}
    </WantsContext.Provider>
  );
}

export function useWants() {
  const api = useContext(WantsContext);
  if (!api) throw new Error("WantsProvider is missing");
  return api;
}

const actionLabel = (level: Level, placeName: string) =>
  `${level === "none" ? "بریم" : level === "ordinary" ? "حتماً بریم" : "برداشتن بریم"}: ${placeName}`;

/** Your own seat: one tap moves it empty → «بریم» → «حتماً بریم» → empty. The hit area is at least 44 × 44. */
function MySeat({ placeId, placeName, size, othersWanting }: { placeId: string; placeName: string; size: SeatSize; othersWanting: number }) {
  const { me, snapshot, choose, cueId } = useWants();
  const snap = snapshot(placeId);
  if (!snap) return null;
  const hit = size === 24 ? "-m-2.5 h-11 w-11" : "-m-1 h-12 w-12";
  const initial = initialOf(me.name);
  return (
    <button
      type="button"
      onClick={() => choose(placeId, othersWanting)}
      aria-label={actionLabel(snap.level, placeName)}
      aria-disabled={!snap.usable || undefined}
      className={cx("relative z-10 grid shrink-0 place-items-center rounded-full active:[&>span]:scale-90", hit, !snap.usable && "opacity-50")}
    >
      {snap.level === "none" ? (
        <EmptySeat size={size} initial={initial} className={cueId === placeId ? "seat-cue" : undefined} />
      ) : (
        <Seat size={size} scale={me.scale} initial={initial} strong={snap.level === "strong"} />
      )}
    </button>
  );
}

export interface ShownWant extends OtherWant {
  scale: PersonScale;
}

/**
 * The row's seats on line 2 at the left edge (DESIGN.md row anatomy). Others: one or two seats, three or more:
 * one seat and «+N»; on a list of three or more, «همه» when every member wants it. One-member list: only your
 * solid seat on a place you marked «حتماً بریم» (`soloSeat`), kept until the next load so the row never changes shape.
 */
export function RowWants({ placeId, placeName, others, soloSeat }: { placeId: string; placeName: string; others: ShownWant[]; soloSeat: boolean }) {
  const { memberCount, snapshot } = useWants();
  const snap = snapshot(placeId);
  if (!snap) return null;
  const seat = <MySeat placeId={placeId} placeName={placeName} size={24} othersWanting={others.length} />;
  if (memberCount <= 1) return soloSeat ? <span className="flex shrink-0 items-center">{seat}</span> : null;
  const everyone = memberCount >= 3 && snap.level !== "none" && others.length + 1 >= memberCount;
  const s = (o: ShownWant, cls?: string) => <Seat key={o.userId} size={24} scale={o.scale} initial={initialOf(o.name)} strong={o.level === "strong"} className={cls} />;
  // Seats are pictures (aria-hidden): screen readers get the same words place details shows.
  const spoken = detailsLine({ memberCount, mine: snap.level, others });
  return (
    <span className="flex shrink-0 items-center gap-[5px]">
      {spoken ? <span className="sr-only">{spoken}</span> : null}
      {everyone ? (
        <span className="text-[13px] font-semibold" aria-hidden>همه</span>
      ) : others.length === 0 ? null : (
        <span className="flex items-center">
          {s(others[0])}
          {others.length === 2 ? s(others[1], "-ms-[7px]") : null}
          {others.length > 2 ? (
            <span className="-ms-[7px]">
              <CountSeat size={24} count={others.length - 1} />
            </span>
          ) : null}
        </span>
      )}
      {seat}
    </span>
  );
}

/**
 * Place details: the same seats at 40 px with the words beside them, and a quiet «حتماً بریم» while your own
 * level is «بریم» (one-member list: whenever it is not yet «حتماً بریم»). Others overlap by 10 like the header;
 * your seat keeps 8 from them; more than three others: two seats and «+N».
 */
export function DetailsWants({ placeId, placeName, others }: { placeId: string; placeName: string; others: ShownWant[] }) {
  const { memberCount, snapshot, choose } = useWants();
  const snap = snapshot(placeId);
  if (!snap) return null;
  const solo = memberCount <= 1;
  const line = detailsLine({ memberCount, mine: snap.level, others });
  const showStrong = solo ? snap.level !== "strong" : snap.level === "ordinary";
  const shown = others.length > 3 ? others.slice(0, 2) : others;
  return (
    <div className="flex min-h-14 items-center gap-2.5 py-2">
      {!solo || snap.level === "strong" ? (
        <span className="flex shrink-0 items-center gap-2">
          {!solo && others.length > 0 ? (
            <span className="flex items-center">
              {shown.map((o, i) => (
                <Seat key={o.userId} size={40} scale={o.scale} initial={initialOf(o.name)} strong={o.level === "strong"} className={i > 0 ? "-ms-2.5" : undefined} />
              ))}
              {others.length > 3 ? (
                <span className="-ms-2.5">
                  <CountSeat size={40} count={others.length - 2} />
                </span>
              ) : null}
            </span>
          ) : null}
          <MySeat placeId={placeId} placeName={placeName} size={40} othersWanting={others.length} />
        </span>
      ) : null}
      {line ? <span className="min-w-0 text-[14px] leading-5 text-balance text-sub">{line}</span> : null}
      {showStrong ? (
        <button
          type="button"
          onClick={() => choose(placeId, others.length, "strong")}
          disabled={!snap.usable}
          // 36 high as drawn (B1, B4); the hit area reaches 44.
          className="relative ms-auto h-9 shrink-0 rounded-[10px] bg-fill px-3.5 text-[14px] font-semibold text-ink after:absolute after:-inset-1 after:content-[''] active:bg-fill-press disabled:text-sub"
        >
          حتماً بریم
        </button>
      ) : null}
    </div>
  );
}
