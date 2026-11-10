import { describe, expect, it } from "vitest";
import { type WantCommand, type WantCurrent, type WantNotice, type WantOutcome, type WantSnapshot, PlaceWantSync, nextLevel } from "./want-sync";

type Result<T> = { ok: true; data: T } | { ok: false; error: string };

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

const tokens = { membershipGeneration: "m1", placeGeneration: "p1", revision: 3 };
const initial: WantCurrent = { usable: true, level: "none", tokens };

function harness(start: WantCurrent = initial) {
  const sent: { command: WantCommand; reply: ReturnType<typeof deferred<Result<WantOutcome>>> }[] = [];
  const reads: ReturnType<typeof deferred<Result<WantCurrent>>>[] = [];
  const seen: { snapshot: WantSnapshot; notice?: WantNotice }[] = [];
  let ids = 0;
  const sync = new PlaceWantSync(
    "place",
    start,
    {
      send: (_placeId, command) => {
        const reply = deferred<Result<WantOutcome>>();
        sent.push({ command, reply });
        return reply.promise;
      },
      read: () => {
        const reply = deferred<Result<WantCurrent>>();
        reads.push(reply);
        return reply.promise;
      },
    },
    (snapshot, notice) => seen.push({ snapshot, notice }),
    () => `stream-${++ids}`,
  );
  const settle = () => new Promise((r) => setTimeout(r, 0));
  return { sync, sent, reads, seen, settle, last: () => seen[seen.length - 1] };
}

describe("PlaceWantSync", () => {
  it("cycles empty → بریم → حتماً بریم → empty", () => {
    expect(["none", "ordinary", "strong"].map((l) => nextLevel(l as never))).toEqual(["ordinary", "strong", "none"]);
  });

  it("sends the explicit level with the page's stream, sequence 1 and the loaded revision", async () => {
    const h = harness();
    h.sync.choose("ordinary");
    expect(h.sync.snapshot()).toEqual({ level: "ordinary", usable: true, busy: true });
    expect(h.sent[0].command).toEqual({ level: "ordinary", membershipGeneration: "m1", placeGeneration: "p1", streamId: "stream-1", sequence: 1, expectedRevision: 3 });
    h.sent[0].reply.resolve({ ok: true, data: { kind: "saved", revision: 4 } });
    await h.settle();
    expect(h.sync.snapshot()).toEqual({ level: "ordinary", usable: true, busy: false });
  });

  it("coalesces rapid taps into one follow-up on the same stream, in order", async () => {
    const h = harness();
    h.sync.choose("ordinary");
    h.sync.choose("strong");
    h.sync.choose("none");
    h.sync.choose("ordinary");
    h.sync.choose("strong");
    expect(h.sent).toHaveLength(1);
    expect(h.sync.snapshot().level).toBe("strong");
    h.sent[0].reply.resolve({ ok: true, data: { kind: "saved", revision: 4 } });
    await h.settle();
    expect(h.sent).toHaveLength(2);
    expect(h.sent[1].command).toMatchObject({ level: "strong", streamId: "stream-1", sequence: 2 });
    h.sent[1].reply.resolve({ ok: true, data: { kind: "saved", revision: 5 } });
    await h.settle();
    expect(h.sync.snapshot()).toEqual({ level: "strong", usable: true, busy: false });
    // later taps keep the same stream and the next sequence
    h.sync.choose("none");
    expect(h.sent[2].command).toMatchObject({ level: "none", streamId: "stream-1", sequence: 3 });
  });

  it("sends nothing more when the taps end where the saved level is", async () => {
    const h = harness();
    h.sync.choose("ordinary");
    h.sync.choose("strong");
    h.sync.choose("none");
    h.sync.choose("ordinary");
    h.sent[0].reply.resolve({ ok: true, data: { kind: "saved", revision: 4 } });
    await h.settle();
    expect(h.sent).toHaveLength(1);
    expect(h.sync.snapshot()).toEqual({ level: "ordinary", usable: true, busy: false });
  });

  it("on a conflict shows the current state, drops queued taps and starts a new stream with the fresh revision", async () => {
    const h = harness();
    h.sync.choose("ordinary");
    h.sync.choose("strong");
    const current: WantCurrent = { usable: true, level: "ordinary", tokens: { membershipGeneration: "m2", placeGeneration: "p1", revision: 9 } };
    h.sent[0].reply.resolve({ ok: true, data: { kind: "stale", current } });
    await h.settle();
    expect(h.sent).toHaveLength(1);
    expect(h.last()).toEqual({ snapshot: { level: "ordinary", usable: true, busy: false }, notice: { kind: "stale" } });
    h.sync.choose("strong");
    expect(h.sent[1].command).toEqual({ level: "strong", membershipGeneration: "m2", placeGeneration: "p1", streamId: "stream-2", sequence: 1, expectedRevision: 9 });
  });

  it("never replays after an unknown outcome; reads the truth and says nothing when the tap landed", async () => {
    const h = harness();
    h.sync.choose("ordinary");
    h.sent[0].reply.reject(new Error("network"));
    await h.settle();
    expect(h.reads).toHaveLength(1);
    h.sync.choose("strong"); // made during the check: dropped, not replayed
    h.reads[0].resolve({ ok: true, data: { usable: true, level: "ordinary", tokens: { ...tokens, revision: 4 } } });
    await h.settle();
    expect(h.sent).toHaveLength(1);
    expect(h.last()).toEqual({ snapshot: { level: "ordinary", usable: true, busy: false }, notice: undefined });
    h.sync.choose("strong");
    expect(h.sent[1].command).toMatchObject({ streamId: "stream-2", sequence: 1, expectedRevision: 4 });
  });

  it("shows the server's reason and the true level when a tap is refused", async () => {
    const h = harness();
    h.sync.choose("ordinary");
    h.sent[0].reply.resolve({ ok: false, error: "این انتخاب هنوز فعال نیست." });
    await h.settle();
    h.reads[0].resolve({ ok: true, data: { usable: false, level: "none", tokens } });
    await h.settle();
    expect(h.last()).toEqual({ snapshot: { level: "none", usable: false, busy: false }, notice: { kind: "failed", message: "این انتخاب هنوز فعال نیست." } });
    expect(h.sync.choose("ordinary")).toBe(false);
    expect(h.sent).toHaveLength(1);
  });

  it("falls back to the last saved level when even the check fails", async () => {
    const h = harness({ ...initial, level: "strong" });
    h.sync.choose("none");
    h.sent[0].reply.reject(new Error("network"));
    await h.settle();
    h.reads[0].reject(new Error("network"));
    await h.settle();
    expect(h.last()).toEqual({ snapshot: { level: "strong", usable: true, busy: false }, notice: { kind: "unknown" } });
    h.sync.choose("none");
    expect(h.sent[1].command).toMatchObject({ streamId: "stream-2", sequence: 1, expectedRevision: 3 });
  });

  it("shows the server's reason when both the tap and the check are refused (removed from the list)", async () => {
    const h = harness();
    h.sync.choose("ordinary");
    h.sent[0].reply.resolve({ ok: false, error: "این لیست پیدا نشد" });
    await h.settle();
    h.reads[0].resolve({ ok: false, error: "این لیست پیدا نشد" });
    await h.settle();
    expect(h.last()).toEqual({ snapshot: { level: "none", usable: true, busy: false }, notice: { kind: "failed", message: "این لیست پیدا نشد" } });
  });

  it("refuses taps where wants are not usable", () => {
    const h = harness({ ...initial, usable: false });
    expect(h.sync.choose("ordinary")).toBe(false);
    expect(h.sent).toHaveLength(0);
  });
});
