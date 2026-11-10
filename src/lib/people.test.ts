import { describe, expect, it } from "vitest";
import { type OtherWant, PEOPLE_SCALES, agreementMessage, detailsLine, homeScale, listColours, orderWanters, pickLine, stripLabel } from "./people";

const sara: OtherWant = { userId: "s", name: "سارا", level: "ordinary" };
const saraStrong: OtherWant = { ...sara, level: "strong" };
const mina: OtherWant = { userId: "m", name: "مینا", level: "ordinary" };
const reza: OtherWant = { userId: "r", name: "رضا", level: "ordinary" };

/** Account ids whose home colour is scale, found by search so the tests do not depend on hash details. */
function idsWithHome(scale: string, count: number): string[] {
  const ids: string[] = [];
  for (let i = 0; ids.length < count; i++) if (homeScale(`acct-${i}`) === scale) ids.push(`acct-${i}`);
  return ids;
}

describe("people's colours", () => {
  it("gives each account a stable home colour from the six user-made scales", () => {
    for (const id of ["a", "b", "u_123", "0f4c-uuid"]) {
      expect(PEOPLE_SCALES).toContain(homeScale(id));
      expect(homeScale(id)).toBe(homeScale(id));
    }
    expect(new Set(Array.from({ length: 60 }, (_, i) => homeScale(`user-${i}`))).size).toBe(6);
  });

  it("keeps the earlier member's home colour and moves a later member with the same home to the next free scale", () => {
    const [creator, joiner] = idsWithHome("cyan", 2);
    const colours = listColours([{ userId: creator }, { userId: joiner }]);
    expect(colours.get(creator)).toBe("cyan");
    expect(colours.get(joiner)).toBe("pink");
    // the order is the joining order: swap it and the colours swap
    const swapped = listColours([{ userId: joiner }, { userId: creator }]);
    expect(swapped.get(joiner)).toBe("cyan");
    expect(swapped.get(creator)).toBe("pink");
  });

  it("wraps around DESIGN.md's order when the later scales are taken", () => {
    const [a, b] = idsWithHome("jade", 2);
    expect(listColours([{ userId: a }, { userId: b }]).get(b)).toBe("plum");
  });

  it("makes six members all distinct, even when they all share a home colour", () => {
    const six = idsWithHome("iris", 6).map((userId) => ({ userId }));
    const colours = listColours(six);
    expect(new Set(colours.values()).size).toBe(6);
    expect(six.map((m) => colours.get(m.userId))).toEqual(["iris", "grass", "cyan", "pink", "jade", "plum"]);
  });

  it("gives the seventh member on their home colour, accepting a repeat", () => {
    const seven = idsWithHome("grass", 7).map((userId) => ({ userId }));
    const colours = listColours(seven);
    expect(colours.get(seven[6].userId)).toBe("grass");
    expect(new Set(seven.slice(0, 6).map((m) => colours.get(m.userId))).size).toBe(6);
  });

  it("leaves members with free home colours on them", () => {
    const [p] = idsWithHome("plum", 1);
    const [j] = idsWithHome("jade", 1);
    const colours = listColours([{ userId: p }, { userId: j }]);
    expect([colours.get(p), colours.get(j)]).toEqual(["plum", "jade"]);
  });
});

describe("members strip", () => {
  it("labels one, two and more members", () => {
    expect(stripLabel(1, null)).toBe("فقط تو");
    expect(stripLabel(2, "سارا")).toBe("سارا و تو");
    expect(stripLabel(4, "سارا")).toBe("تو و ۳ نفر دیگه");
  });

  it("orders wanters: the adder first, then the strip's order", () => {
    expect(orderWanters([sara, mina, reza], "r", ["a", "s", "m", "r"]).map((w) => w.userId)).toEqual(["r", "s", "m"]);
  });
});

describe("place details line (product decision 1, the prototype's words())", () => {
  it.each([
    [1, "strong", [], "حتماً بریم"],
    [1, "ordinary", [], ""],
    [1, "none", [], ""],
    [2, "ordinary", [], "فقط تو گفتی بریم"],
    [2, "strong", [], "فقط تو گفتی حتماً بریم"],
    [4, "ordinary", [sara], "تو و سارا گفتید بریم"],
    [4, "strong", [sara, mina], "تو و ۲ نفر دیگه گفتید بریم"],
    [2, "none", [sara], "سارا گفته بریم"],
    [2, "none", [saraStrong], "سارا گفته حتماً بریم"],
    [4, "none", [saraStrong, mina], "سارا و مینا گفتن بریم"],
    [10, "none", [sara, mina, reza], "۳ نفر گفتن بریم"],
    [2, "ordinary", [sara], "هر دو گفتید بریم"],
    [4, "ordinary", [sara, mina, reza], "همه گفتید بریم"],
    [4, "none", [], ""],
  ] as const)("%i members, mine %s, %j → %s", (memberCount, mine, others, line) => {
    expect(detailsLine({ memberCount, mine, others: [...others] })).toBe(line);
  });
});

describe("pick-one line (the prototype's doPick())", () => {
  it.each([
    [2, "none", [sara], "سارا گفته بریم"],
    [2, "ordinary", [saraStrong], "سارا هم گفته بریم"],
    [4, "none", [sara, reza], "سارا و رضا گفتن بریم"],
    [4, "ordinary", [sara, reza], "سارا و رضا هم گفتن بریم"],
    [10, "none", [sara, mina, reza], "۳ نفر گفتن بریم"],
    [10, "strong", [sara, mina, reza], "۳ نفر دیگه هم گفتن بریم"],
    [2, "ordinary", [], "تو گفتی بریم"],
    [1, "strong", [], "حتماً بریم"],
    [1, "ordinary", [], ""],
    [2, "none", [], ""],
  ] as const)("%i members, mine %s, %j → %s", (memberCount, mine, others, line) => {
    expect(pickLine({ memberCount, mine, others: [...others] })).toBe(line);
  });
});

describe("messages after a tap", () => {
  it("says nothing on a plain tap, «حتماً بریم» on strong, and names agreement only when your tap completes it", () => {
    expect(agreementMessage(2, 0, "none", "ordinary")).toBeNull();
    expect(agreementMessage(2, 1, "none", "ordinary")).toBe("هر دو گفتید بریم");
    expect(agreementMessage(4, 3, "none", "ordinary")).toBe("همه گفتید بریم");
    expect(agreementMessage(4, 2, "none", "ordinary")).toBeNull();
    expect(agreementMessage(2, 1, "ordinary", "strong")).toBe("حتماً بریم");
    expect(agreementMessage(2, 1, "strong", "none")).toBeNull();
    expect(agreementMessage(1, 0, "none", "ordinary")).toBeNull();
  });

  it("shows no message at all on a one-member list, not even «حتماً بریم»", () => {
    expect(agreementMessage(1, 0, "ordinary", "strong")).toBeNull();
    expect(agreementMessage(1, 0, "none", "strong")).toBeNull();
    expect(agreementMessage(0, 0, "none", "strong")).toBeNull();
  });
});
