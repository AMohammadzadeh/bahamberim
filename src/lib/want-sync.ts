/**
 * The client side of #239's want protocol (ADR 0007), one instance per place on a screen:
 *
 * - Every tap names the explicit new level; the screen shows it at once.
 * - One request in flight per place. Taps made meanwhile are coalesced: only the latest is sent once the
 *   first settles, and not at all if it equals the saved level.
 * - The stream UUID and its next sequence are kept until the page goes away, so a slow and a fast request
 *   from the same page are ordered by sequence on the server, not by arrival.
 * - A conflict («stale») comes back with the current level and tokens: the screen shows them, queued taps are
 *   dropped and the stream is forgotten, so the next deliberate tap starts a new stream with the fresh revision.
 * - Any other failure leaves the outcome unknown: nothing is replayed. The current level is read instead; if
 *   that also fails the last saved level is shown with the "result unknown" message.
 */

export type Level = "none" | "ordinary" | "strong";

export interface WantTokens {
  membershipGeneration: string;
  placeGeneration: string;
  revision: number;
}

export interface WantCurrent {
  /** wants are on and the place is still to do */
  usable: boolean;
  level: Level;
  tokens: WantTokens;
}

export type WantOutcome = { kind: "saved"; revision: number } | { kind: "stale"; current: WantCurrent };

export interface WantCommand {
  level: Level;
  membershipGeneration: string;
  placeGeneration: string;
  streamId: string;
  sequence: number;
  expectedRevision: number;
}

type Result<T> = { ok: true; data: T } | { ok: false; error: string };

export interface WantTransport {
  send(placeId: string, command: WantCommand): Promise<Result<WantOutcome>>;
  read(placeId: string): Promise<Result<WantCurrent>>;
}

export type WantNotice =
  | { kind: "stale" }
  | { kind: "failed"; message: string }
  | { kind: "unknown" };

export interface WantSnapshot {
  level: Level;
  usable: boolean;
  /** a request is on its way or its outcome is being checked */
  busy: boolean;
}

/** One tap moves your seat: empty → «بریم» → «حتماً بریم» → empty. */
export const nextLevel = (level: Level): Level => (level === "none" ? "ordinary" : level === "ordinary" ? "strong" : "none");

export const STALE_MESSAGE = "این انتخاب تغییر کرده بود. دوباره بررسی کن.";
export const FAILED_MESSAGE = "مشکلی پیش اومد. دوباره امتحان کن.";
export const UNKNOWN_MESSAGE = "نتیجهٔ ذخیره مشخص نشد. لیست رو بررسی کن.";

export class PlaceWantSync {
  private shown: Level;
  private saved: Level;
  private tokens: WantTokens;
  private usable: boolean;
  private stream: { id: string; next: number } | null = null;
  private busy = false;
  private queued: Level | null = null;

  constructor(
    private readonly placeId: string,
    initial: WantCurrent,
    private readonly transport: WantTransport,
    private readonly onChange: (snapshot: WantSnapshot, notice?: WantNotice) => void,
    private readonly newId: () => string = () => crypto.randomUUID(),
  ) {
    this.shown = this.saved = initial.level;
    this.tokens = { ...initial.tokens };
    this.usable = initial.usable;
  }

  snapshot(): WantSnapshot {
    return { level: this.shown, usable: this.usable, busy: this.busy };
  }

  /** The person chose `level`. Returns false when the seat cannot be used (wants off, place visited). */
  choose(level: Level): boolean {
    if (!this.usable) return false;
    this.shown = level;
    if (this.busy) {
      this.queued = level;
      this.emit();
    } else {
      void this.dispatch(level);
    }
    return true;
  }

  private emit(notice?: WantNotice) {
    this.onChange(this.snapshot(), notice);
  }

  private adopt(current: WantCurrent) {
    this.shown = this.saved = current.level;
    this.tokens = { ...current.tokens };
    this.usable = current.usable;
  }

  private async dispatch(level: Level): Promise<void> {
    this.busy = true;
    this.stream ??= { id: this.newId(), next: 1 };
    const command: WantCommand = {
      level,
      membershipGeneration: this.tokens.membershipGeneration,
      placeGeneration: this.tokens.placeGeneration,
      streamId: this.stream.id,
      sequence: this.stream.next++,
      expectedRevision: this.tokens.revision,
    };
    this.emit();
    let result: Result<WantOutcome> | null;
    try {
      result = await this.transport.send(this.placeId, command);
    } catch {
      result = null;
    }

    if (result?.ok && result.data.kind === "saved") {
      this.saved = level;
      this.tokens.revision = result.data.revision;
      const queued = this.queued;
      this.queued = null;
      if (queued !== null && queued !== this.saved) return this.dispatch(queued);
      this.busy = false;
      this.emit();
      return;
    }

    // From here on, never replay: drop whatever was queued and forget the stream.
    this.queued = null;
    this.stream = null;
    if (result?.ok && result.data.kind === "stale") {
      this.adopt(result.data.current);
      this.busy = false;
      this.emit({ kind: "stale" });
      return;
    }

    const message = result && !result.ok ? result.error : null;
    let current: Result<WantCurrent> | null;
    try {
      current = await this.transport.read(this.placeId);
    } catch {
      current = null;
    }
    this.queued = null;
    this.busy = false;
    if (current?.ok) {
      const landed = current.data.level === level;
      this.adopt(current.data);
      this.emit(landed && !message ? undefined : { kind: "failed", message: message ?? FAILED_MESSAGE });
    } else {
      // The server refused (for example: no longer a member) and cannot be asked either: show its reason.
      // Only a request whose fate is unknown (no answer at all) gets the "result unknown" message.
      this.shown = this.saved;
      this.emit(message ? { kind: "failed", message } : { kind: "unknown" });
    }
  }
}
