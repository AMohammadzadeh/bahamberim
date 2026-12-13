import { afterEach, expect, it, vi } from "vitest";
import { reviewQueue } from "./instagram-review";

const url = "https://instagram.com/reel/Example1/?igsh=private#tracking";
const canonical = "https://www.instagram.com/reel/Example1/";
const day = 86_400_000;
const now = Date.UTC(2026, 9, 1);
const setup = (visible: (ref: string) => boolean = () => true) => {
  vi.useFakeTimers();
  vi.setSystemTime(now);
  return reviewQueue({ visible, authorized: actor => actor === "reviewer" });
};
afterEach(() => vi.useRealTimers());

it("exposes only verified references to reviewers, deduplicates without extending life and purges without visits", () => {
  const queue = setup();
  queue.candidate(url, now)?.("miss");
  vi.advanceTimersByTime(day);
  queue.candidate(canonical, now + day)?.("mismatch");
  expect(queue.read("stranger")).toEqual([]);
  expect(queue.read("reviewer")).toEqual([{ reference: canonical, version: 1, reason: "miss", expires: now + 30 * day }]);
  vi.advanceTimersByTime(29 * day);
  expect(vi.getTimerCount()).toBe(0);
  expect(queue.read("reviewer")).toEqual([]);
});

it("requires fresh public evidence before binding, retaining and displaying, including after a verifier failure", () => {
  let visible = false;
  const queue = setup(ref => {
    if (ref !== canonical) throw Error("noncanonical");
    return visible;
  });
  expect(queue.candidate(url, now)).toBeUndefined();
  visible = true;
  const candidate = queue.candidate(url, now);
  visible = false;
  candidate?.("miss");
  visible = true;
  expect(queue.read("reviewer")).toEqual([]);
  queue.candidate(url, now)?.("miss");
  visible = false;
  expect(queue.read("reviewer")).toEqual([]);
  visible = true;
  expect(queue.read("reviewer")).toEqual([]);
  expect(setup(() => { throw Error("offline"); }).candidate(url, now)).toBeUndefined();
});

it("rejects unsupported URLs, private lookalikes and expired shares, and allows early removal", () => {
  const queue = setup();
  for (const bad of ["https://instagram.com.evil.test/p/ABC", "https://a@instagram.com/p/ABC/",
    "https://instagram.com/stories/abc", "https://instagram.com/a/../p/ABC", "bad"]) {
    expect(queue.candidate(bad, now)).toBeUndefined();
  }
  expect(queue.candidate(url, now - 30 * day)).toBeUndefined();
  queue.candidate(url, now)?.("mismatch");
  queue.remove("stranger", canonical);
  expect(queue.read("reviewer")).toHaveLength(1);
  queue.remove("reviewer", canonical);
  expect(queue.read("reviewer")).toEqual([]);
  expect(vi.getTimerCount()).toBe(0);
});
it("invalidates pending duplicate admissions when a reviewer removes a post", () => {
  const queue = setup();
  const later = queue.candidate(url, now);
  queue.candidate(url, now)?.("miss");
  queue.remove("reviewer", canonical);
  later?.("mismatch");
  expect(queue.read("reviewer")).toEqual([]);
  expect(vi.getTimerCount()).toBe(0);
});

it("retains the first qualifying share deadline when saves arrive in reverse order", () => {
  const queue = setup();
  const first = queue.candidate(url, now);
  vi.advanceTimersByTime(60000);
  queue.candidate(url, Date.now())?.("miss");
  first?.("mismatch");
  expect(queue.read("reviewer")[0].expires).toBe(now + 30 * day);
  vi.advanceTimersByTime(30 * day - 60000);
  expect(queue.read("reviewer")).toEqual([]);
});
