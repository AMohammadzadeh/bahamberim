import { describe, expect, it } from "vitest";
import { createFakeSearch, createPhotonSearch, pickCity } from "./search";

const entries = [
  { name: "کافه رستوران چیز فکتوری", address: "موحد دانش", city: "تهران", lat: 35.8048687, lng: 51.4766405, suggestedKind: "restaurant" as const },
  { name: "طهران باربیکیو شریعتی", address: "شریعتی", city: "تهران", lat: 35.7997369, lng: 51.433544, suggestedKind: "restaurant" as const },
  { name: "طهران باربیکیو فخار مقدم", address: "فخار مقدم", city: "تهران", lat: 35.7661083, lng: 51.3575375, suggestedKind: "restaurant" as const },
];

describe("fake search", () => {
  it("finds places by Persian name, nearest first", async () => {
    const search = createFakeSearch(entries);
    const near = { lat: 35.7661, lng: 51.3575 };
    const results = await search.search("طهران باربیکیو", { near });
    expect(results.map((r) => r.address)).toEqual(["فخار مقدم", "شریعتی"]);
    expect(results[0].distanceKm).toBeLessThan(0.1);
  });

  it("describes what is near a point", async () => {
    const search = createFakeSearch(entries);
    expect(await search.reverse({ lat: 35.8049, lng: 51.4766 })).toEqual({ label: "موحد دانش", city: "تهران" });
    expect(await search.reverse({ lat: 30, lng: 50 })).toBeNull();
  });

  it("returns nothing for short or unknown queries", async () => {
    const search = createFakeSearch(entries);
    expect(await search.search("ط")).toEqual([]);
    expect(await search.search("باروکال")).toEqual([]);
  });
});

describe("Photon provider", () => {
  const photon = {
    features: [
      {
        geometry: { coordinates: [51.4766405, 35.8048687] },
        properties: { name: "کافه رستوران چیز فکتوری", street: "موحد دانش", district: "تجریش", city: "تهران", osm_key: "amenity", osm_value: "restaurant" },
      },
      { geometry: { coordinates: [51.4, 35.7] }, properties: { street: "بدون اسم" } },
      { geometry: { coordinates: [51.41, 35.71] }, properties: { name: "پارک ملت", osm_key: "leisure", osm_value: "park" } },
      { geometry: { coordinates: [51.42, 35.72] }, properties: { name: "کافه‌ی ایرانی", osm_key: "amenity", osm_value: "cafe" } },
    ],
  };

  it("turns Photon features into results and skips unnamed ones", async () => {
    let requested = "";
    const fetcher = (async (url: string) => {
      requested = url;
      return new Response(JSON.stringify(photon));
    }) as unknown as typeof fetch;
    const search = createPhotonSearch("https://photon.example/", fetcher);
    const results = await search.search("چیز", { near: { lat: 35.8, lng: 51.47 } });
    expect(requested).toContain("https://photon.example/api?");
    expect(requested).toContain("lat=35.8");
    expect(results.map((r) => [r.name, r.suggestedKind])).toEqual([
      ["کافه رستوران چیز فکتوری", "restaurant"],
      ["پارک ملت", "sight"],
      ["کافه‌ی ایرانی", "cafe"],
    ]);
    expect(results[0]).toMatchObject({ address: "موحد دانش، تجریش", city: "تهران", lat: 35.8048687, lng: 51.4766405 });
  });

  it("reports an outage in words the person can use", async () => {
    const down = (async () => new Response("", { status: 502 })) as unknown as typeof fetch;
    await expect(createPhotonSearch("https://photon.example", down).search("چیز")).rejects.toMatchObject({ code: "unavailable" });
    const broken = (async () => {
      throw new Error("network");
    }) as unknown as typeof fetch;
    await expect(createPhotonSearch("https://photon.example", broken).search("چیز")).rejects.toMatchObject({ code: "unavailable" });
  });

  it("describes a point from the reverse lookup and tolerates failures", async () => {
    const ok = (async () =>
      new Response(JSON.stringify({ features: [{ properties: { street: "سرو غربی", district: "سعادت‌آباد", city: "تهران" } }] }))) as unknown as typeof fetch;
    expect(await createPhotonSearch("https://photon.example", ok).reverse({ lat: 35.78, lng: 51.37 })).toEqual({
      label: "سرو غربی، سعادت‌آباد",
      city: "تهران",
    });
    const down = (async () => {
      throw new Error("x");
    }) as unknown as typeof fetch;
    expect(await createPhotonSearch("https://photon.example", down).reverse({ lat: 1, lng: 1 })).toBeNull();
  });

  it("does not call the service for very short queries", async () => {
    const fetcher = (() => {
      throw new Error("must not be called");
    }) as unknown as typeof fetch;
    expect(await createPhotonSearch("https://photon.example", fetcher).search(" ")).toEqual([]);
  });
});

describe("pickCity", () => {
  it("keeps a real city and replaces an administrative district with a place name people use", () => {
    expect(pickCity({ city: "تهران" })).toBe("تهران");
    expect(pickCity({ city: "بخش رودبار قصران", county: "شهرستان شمیرانات", state: "استان تهران" })).toBe("شمیرانات");
    expect(pickCity({ city: "دهستان بالاتجن", state: "استان مازندران" })).toBe("مازندران");
    expect(pickCity({ city: "بخش مرکزی" })).toBe("بخش مرکزی");
    expect(pickCity({})).toBeNull();
  });
});
