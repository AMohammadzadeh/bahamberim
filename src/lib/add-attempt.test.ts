import { expect, it, vi } from "vitest";
import { checkpointAdd, observeAdd, finishAdd, leaveAdd } from "./add-attempt";

it("counts a departure once, preserves internal steps and clears only a saved tab", () => {
  const tabs = [new Map(), new Map()];
  const emit = vi.fn();
  for (const tab of tabs) {
    vi.stubGlobal("sessionStorage", { getItem: tab.get.bind(tab), setItem: tab.set.bind(tab), removeItem: tab.delete.bind(tab) });
    observeAdd("u", "l", "search", "tab", emit);
    observeAdd("u", "l", "pin", "other", emit);
    leaveAdd("/l/l/add/form", emit);
    if (tab === tabs[0]) finishAdd("l");
    leaveAdd("/l/l", emit);
    leaveAdd("/l/l", emit);
  }
  vi.unstubAllGlobals();
  expect(emit.mock.calls.map(([e]) => e.type)).toEqual(["add_opened", "add_opened", "add_abandoned"]);
  expect(emit.mock.calls[2][0].last_step).toBe("pin");
});

it("discards expired attempts and changes of actor, preserving a new list across a late save", () => {
  const tab = new Map();
  const emit = vi.fn();
  vi.stubGlobal("sessionStorage", { getItem: tab.get.bind(tab), setItem: tab.set.bind(tab), removeItem: tab.delete.bind(tab) });
  vi.useFakeTimers();
  try {
    observeAdd("a", "l", "link", "other", emit);
    observeAdd("b", "l", "form", "other", emit);
    vi.advanceTimersByTime(30 * 60_000);
    leaveAdd("/", emit);
    observeAdd("b", "l", "form", "other", emit);
    observeAdd("b", "next", "search_no_results", "tab", emit);
    finishAdd("l");
    leaveAdd("/", emit);
    expect(emit.mock.calls.filter(([e]) => e.type === "add_abandoned").map(([e]) => e.last_step))
      .toEqual(["form", "search_no_results"]);
  } finally {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  }
});

it("a copied tab cannot inherit a live attempt, but a reload resumes it", () => {
  const emit = vi.fn();
  const original = new Map<string, string>();
  const selectTab = (tab: Map<string, string>) => vi.stubGlobal("sessionStorage", {
    getItem: tab.get.bind(tab), setItem: tab.set.bind(tab), removeItem: tab.delete.bind(tab),
  });
  try {
    selectTab(original);
    const first = sessionStorage;
    observeAdd("u", "l", "search", "tab", emit);
    selectTab(new Map(original));
    observeAdd("u", "l", "form", "other", emit);
    leaveAdd("/", emit);
    vi.stubGlobal("sessionStorage", first);
    checkpointAdd();
    selectTab(original);
    observeAdd("u", "l", "pin", "other", emit);
    leaveAdd("/", emit);
    expect(emit.mock.calls.map(([event]) => event.type)).toEqual([
      "add_opened", "add_opened", "add_abandoned", "add_abandoned",
    ]);
  } finally {
    vi.unstubAllGlobals();
  }
});
