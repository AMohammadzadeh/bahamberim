import { expect, it } from "vitest";
import { suggestVenue } from "./instagram-venue";
import { rankedVenue, rankedChoices } from "./inbox-ranking";

it("uses the author’s profile for a business and caption clues for a reviewer", () => {
  expect(suggestVenue({ page: "چنار", bio: "کافه | رزرو میز", caption: "امشب کنار هم" })).toBe("چنار");
  expect(suggestVenue({ page: "چنار", bio: "Digital creator", caption: "امشب بریم کافه سپید؟" })).toBe(
    "کافه سپید",
  );
  expect(suggestVenue({ page: "Cafe Luna", caption: "سه کافه در تهران" })).toBe("");
  expect(suggestVenue({ caption: "کافه نور و کافه بهار" })).toBe("");
  expect(suggestVenue({ caption: "کافه «انار»", bio: "Digital creator" })).toBe("انار");
  expect(suggestVenue({ caption: "📍 BBI-abcdefghijklmnopqrstuv" })).toBe("");
});
it("ranks spelling and category variants without choosing a branch on a tie", () => {
  const one = {
    name: "کافه چنار",
    lat: 35,
    lng: 51,
    city: null,
    address: null,
    suggestedKind: null,
    distanceKm: null,
  };
  const branch = { ...one, name: "کافه چنار (ونک)" };
  expect(rankedVenue("چنار", [{ ...one, name: "هتل چنار" }, one])).toEqual(one);
  expect(rankedVenue("چنار", [branch, one])).toBeNull();
  expect(rankedVenue("چنار ونک", [branch, one])).toEqual(branch);
  expect(rankedVenue("کافه چنار", [one, { ...one, lat: 36 }])).toBeNull();
  expect(rankedVenue("رستوران چنار", [one])).toBeNull();
  expect(rankedVenue("کافه", [one])).toBeNull();
});

it("uses a single corroborated brand tag only when the publisher has no display name", () => {
  const post = { author: "orchard.city", caption: "Busy night! #orchard #tehran #restaurant" };
  expect(suggestVenue(post)).toBe("orchard");
  expect(suggestVenue({ ...post, author: "local.guide" })).toBe("");
  expect(suggestVenue({ ...post, caption: "#orchard #tehran" })).toBe("");
  expect(suggestVenue({ ...post, bio: "Digital creator" })).toBe("");
  expect(suggestVenue({ ...post, caption: "#orchard #restaurant #cafe #city" })).toBe("");
});
it("recognizes equivalent café categories, keeping different branches separate", () => {
  const a = {
    name: "کافی شاپ مهتاب",
    lat: 35,
    lng: 51,
    city: null,
    address: null,
    suggestedKind: null,
    distanceKm: null,
  };
  expect(rankedVenue("کافه مهتاب", [a])).toEqual(a);
  expect(rankedVenue("کافه مهتاب", [a, { ...a, name: "کافه بیکری مهتاب", lat: 36 }])).toBeNull();
});
it("puts both plausible branches ahead of lookalikes for manual selection", () => {
  const a = {
    name: "کافی شاپ مهتاب",
    lat: 35,
    lng: 51,
    city: null,
    address: null,
    suggestedKind: null,
    distanceKm: null,
  };
  const b = { ...a, name: "کافه مهتاب (شمال)" };
  const c = { ...a, name: "کافه مهتابی" };
  expect(rankedChoices("کافه مهتاب", [c, b, a])).toEqual([a, b, c]);
});
