import { expect, it, vi } from "vitest";
import { enrichShare, inboxAccess, setPilot, invite, beginPairing, disconnect, deliver, readInbox, updateInbox, matchVenue } from "./inbox";
import { createFakeSearch } from "./search";
import { organize, undoTransfer, originsFor } from "./transfer";
import { listPlaces } from "./places";
import { worldWithList } from "./test-helpers";

const service = { account: "brand", secret: "test-secret" };
const share = { sender: "alice", timestamp: Date.now(), key: "first", text: "",
  attachments: [{ title: "📍کافه نور", url: "https://instagram.com/reel/ABC/?igsh=tracking" }] };

it("defaults closed, consumes one code once and isolates senders, retries and revocation", async () => {
  const { db, ali, sara } = await worldWithList();
  await invite(db, ali, true);
  expect(await inboxAccess(db, ali)).toBeNull();
  await setPilot(db, true);
  await expect(beginPairing(db, sara)).rejects.toMatchObject({code: "forbidden"});
  const code = await beginPairing(db, ali);
  const timestamp = Date.now() + 1;
  const pair = { ...share, timestamp, text: code, attachments: [] };
  await deliver(db, service, pair);
  await deliver(db, service, {...pair, sender: "bob"});
  const post = { ...share, timestamp: timestamp + 1 };
  await deliver(db, service, {...post, sender: "bob"});
  expect(await readInbox(db, ali)).toEqual([]);
  await deliver(db, service, post);
  await deliver(db, service, post);
  expect(await readInbox(db, ali)).toMatchObject([{ query: "کافه نور", url: "https://www.instagram.com/reel/ABC/" }]);
  await expect(readInbox(db, sara)).rejects.toMatchObject({code: "forbidden"});
  await disconnect(db, ali);
  await deliver(db, service, pair);
  await deliver(db, service, {...post, key: "next"});
  expect(await readInbox(db, ali)).toHaveLength(1);
  expect(await inboxAccess(db, ali)).toEqual({ linked: false });
  await invite(db, ali, false);
  expect(await inboxAccess(db, ali)).toBeNull();
});


it("keeps ambiguous matches private, protects corrections and moves a batch atomically", async () => {
  const { db, ali, sara, listId } = await worldWithList();
  await setPilot(db, true);
  for (const owner of [ali, sara]) await invite(db, owner, true);
  const code = await beginPairing(db, ali);
  const timestamp = Date.now() + 1;
  await deliver(db, service, { ...share, timestamp, text: code, attachments: [] });
  const [first, second] = await deliver(db, service, { ...share, timestamp: timestamp + 1,
    attachments: [...share.attachments, { title: "", url: "https://example.test/secret" }] });
  const match = { name: "کافه نور", lat: 35, lng: 51, address: null, city: null, suggestedKind: "cafe" as const };
  await matchVenue(db, createFakeSearch([match, {...match, lat:36}]), first);
  expect((await readInbox(db, ali)).every((item) => item.venue === null)).toBe(true);
  await matchVenue(db, createFakeSearch([match]), first);
  await expect(updateInbox(db, sara, second.id, null)).rejects.toThrow();
  const command = { from:"inbox", ids:[first.id, second.id], to:listId, mode:"move" } as const;
  await expect(organize(db, ali, command)).rejects.toThrow();
  expect(await listPlaces(db, ali, listId)).toHaveLength(0);
  expect(await readInbox(db, ali)).toHaveLength(2);
  const manual = {name:"کافه بهار", address:null, city:null, lat:null, lng:null, kind:null};
  await updateInbox(db, ali, first.id, manual);
  await matchVenue(db, createFakeSearch([match]), first);
  await updateInbox(db, ali, second.id, {...manual, name:"سینما"});
  const receipt = await organize(db, ali, command);
  if (!receipt) throw Error("missing undo");
  expect(await readInbox(db, ali)).toHaveLength(0);
  expect((await listPlaces(db, ali, listId)).map((row) => row.name).sort()).toEqual(["سینما","کافه بهار"]);
  expect(new Set([...(await originsFor(db, ali, listId))!.values()].map(origin => origin.url))).toEqual(new Set([null, "https://www.instagram.com/reel/ABC/"]));
  await undoTransfer(db, ali, receipt);
  expect(await readInbox(db, ali)).toHaveLength(2);
  await setPilot(db, false);
  await expect(organize(db, ali, command)).rejects.toMatchObject({code:"forbidden"});
  await setPilot(db, true);
  expect(await inboxAccess(db, ali)).toEqual({linked:false});
});


it("cannot replay a rejected pairing after the first account disconnects", async () => {
  const { db, ali, sara } = await worldWithList();
  await setPilot(db, true);
  await invite(db, ali, true);
  await invite(db, sara, true);
  const a = await beginPairing(db, ali);
  const b = await beginPairing(db, sara);
  const message = { ...share, timestamp: Date.now() + 1, attachments: [] };
  await deliver(db, service, {...message, text:a});
  await deliver(db, service, {...message, text:b});
  await disconnect(db, ali);
  await deliver(db, service, {...message, text:b});
  expect(await inboxAccess(db, sara)).toEqual({linked:false});
});


it("rejects expired or superseded codes, invalid origins, stale shares and disconnected senders", async () => {
  const { db, ali } = await worldWithList();
  await setPilot(db, true);
  await invite(db, ali, true);
  vi.useFakeTimers({ toFake: ["Date"] });
  try {
    const original = await beginPairing(db, ali);
    const second = await beginPairing(db, ali);
    await deliver(db, service, {...share, timestamp: Date.now(), text:original, attachments:[]});
    expect(await inboxAccess(db, ali)).toEqual({linked:false});
    vi.setSystemTime(Date.now() + 301_000);
    await deliver(db, service, {...share, timestamp: Date.now(), text:second, attachments:[]});
    expect(await inboxAccess(db, ali)).toEqual({linked:false});
    const code = await beginPairing(db, ali);
    await deliver(db, service, {...share, timestamp: Date.now(), text:code, attachments:[]});
    await deliver(db, service, {...share, timestamp: Date.now() + 1, attachments:[
      {title:"", url:"https://instagram.com.evil.example/reel/ABC/"},
    ]});
    vi.setSystemTime(Date.now() + 302_000);
    await deliver(db, service, {...share, key:"late", timestamp:Date.now() - 301_000});
    expect(await readInbox(db, ali)).toMatchObject([{url:null, query:"", venue:null}]);
    await disconnect(db, ali);
    await deliver(db, service, {...share, key:"disconnected", timestamp:Date.now()});
    expect(await readInbox(db, ali)).toMatchObject([{url:null, query:"", venue:null}]);
  } finally {
    vi.useRealTimers();
  }
});


it.each(["disconnect", "revoke"] as const)("rejects an older code first delivered after %s but accepts a new pairing", async (action) => {
  const { db, ali, sara } = await worldWithList();
  await setPilot(db, true);
  await invite(db, ali, true);
  await invite(db, sara, true);
  const a = await beginPairing(db, ali);
  const b = await beginPairing(db, sara);
  const timestamp = Date.now();
  const message = {...share, attachments:[]};
  await deliver(db, service, {...message, timestamp:timestamp + 1, text:b});
  expect(await inboxAccess(db, sara)).toEqual({linked:true});
  if (action === "disconnect") await disconnect(db, sara);
  else await invite(db, sara, false);
  await deliver(db, service, {...message, timestamp, text:a});
  await deliver(db, service, {...share, timestamp:Date.now() + 2});
  expect(await readInbox(db, ali)).toEqual([]);
  expect(await inboxAccess(db, ali)).toEqual({linked:false});
  const fresh = await beginPairing(db, ali);
  const sent = Date.now() + 100;
  await deliver(db, service, {...message, timestamp:sent, text:fresh});
  await deliver(db, service, {...share, timestamp:sent + 1, key:"after"});
  expect(await readInbox(db, ali)).toMatchObject([{ query: "کافه نور" }]);
});

it("enriches a paired share once, carries its cover to members and never replaces an edit", async () => {
  const { db, ali, sara, listId } = await worldWithList();
  await setPilot(db, true);
  await invite(db, ali, true);
  const code = await beginPairing(db, ali);
  const timestamp = Date.now() + 1;
  await deliver(db, service, { ...share, timestamp, text: code, attachments: [] });
  const [post] = await deliver(db, service, {
    ...share,
    timestamp: timestamp + 1,
    attachments: [{ ...share.attachments[0], title: "" }],
  });
  const image = "data:image/webp;base64,QUJD";
  let calls = 0;
  const load = async () => {
    calls++;
    return { page: "چنار", bio: "کافه", caption: "", cover: image };
  };
  const provider = createFakeSearch([
    { name: "کافه چنار", lat: 35, lng: 51, address: null, city: null, suggestedKind: "cafe" },
  ]);
  await enrichShare(db, provider, post, load);
  await enrichShare(db, provider, post, load);
  expect(calls).toBe(1);
  expect(await readInbox(db, ali)).toMatchObject([{ cover: image, query: "چنار", venue: { name: "کافه چنار" } }]);
  await organize(db, ali, { from: "inbox", ids: [post.id], to: listId, mode: "copy" });
  expect([...(await originsFor(db, ali, listId))!.values()]).toMatchObject([{ cover: image }]);
  expect(await originsFor(db, sara, listId)).toBeNull();
  const [late] = await deliver(db, service, { ...share, key: "late", timestamp: timestamp + 2 });
  await enrichShare(db, provider, late, async () => {
    await updateInbox(db, ali, late.id, {
      name: "انتخاب من",
      city: null,
      address: null,
      kind: null,
      lat: null,
      lng: null,
    });
    return load();
  });
  expect((await readInbox(db, ali)).find((i) => i.id === late.id)?.venue?.name).toBe("انتخاب من");
});
it("does not revive a dismissal while the provider responds", async () => {
  const { db, send, items } = await pairedInbox();
  const job = await send("کافه نور");
  await enrichShare(db, createFakeSearch([]), job, async () => {
    await updateInbox(db, job.owner, job.id, null);
    return { caption: "📍کافه بهار", page: "", bio: "" };
  });
  expect(await items()).toEqual([]);
});

async function pairedInbox() {
  const { db, ali } = await worldWithList();
  await setPilot(db, true);
  await invite(db, ali, true);
  const code = await beginPairing(db, ali);
  const timestamp = Date.now() + 1;
  await deliver(db, service, { ...share, timestamp, text: code, attachments: [] });
  const send = async (title: string) => {
    const [post] = await deliver(db, service, {
      ...share, key: title, timestamp: timestamp + 1, attachments: [{ ...share.attachments[0], title }],
    });
    return post;
  };
  return { db, send, items: () => readInbox(db, ali) };
}

it("does not choose a quoted café when other venue evidence competes", async () => {
  const { db, send, items } = await pairedInbox();
  const search = createFakeSearch([
    { name: "کافه چنار", lat: 35, lng: 51, address: null, city: null, suggestedKind: "cafe" },
  ]);
  for (const title of ["کافه «چنار» و کافه بهار", "کافه بهار و کافه «چنار»"]) {
    await matchVenue(db, search, await send(title));
  }
  expect(await items()).toMatchObject([{ query: "", venue: null }, { query: "", venue: null }]);
});

it("keeps café evidence from quoted titles and publisher bios when checking a restaurant result", async () => {
  const { db, send, items } = await pairedInbox();
  const search = {
    ...createFakeSearch([]),
    search: async () => [{
      name: "رستوران چنار", lat: 35, lng: 51, address: null, city: null, suggestedKind: null, distanceKm: null,
    }],
  };
  await matchVenue(db, search, await send("کافه «چنار»"));
  await enrichShare(db, search, await send(""), async () => ({
    page: "چنار", bio: "کافه | رزرو میز", caption: "", cover: null,
  }));
  expect(await items()).toMatchObject([
    { query: expect.stringContaining("چنار"), venue: null },
    { query: expect.stringContaining("چنار"), venue: null },
  ]);
});

it("retains a useful title with neutral metadata but clears it on conflicting evidence", async () => {
  const { db, send, items } = await pairedInbox();
  const search = createFakeSearch([]);
  const job = await send("کافه چنار");
  const bio = { page: "", bio: "Digital creator", caption: "", cover: null };
  await enrichShare(db, search, job, async () => bio);
  expect(await items()).toMatchObject([{ query: "کافه چنار", venue: null }]);
  const second = await send("کافه نور");
  await enrichShare(db, search, second, async () => ({
    ...bio, caption: "کافه چنار و کافه بهار",
  }));
  expect((await items()).find(item => item.id === second.id)).toMatchObject({ query: "", venue: null });
});

it.each(["کافه «چنار»", "کافه چنار"])(
  "does not pin a restaurant from a conflicting bio for %s on initial enrichment or retry",
  async (title) => {
    const { db, send, items } = await pairedInbox();
    const job = await send(title);
    const search = createFakeSearch([
      { name: "رستوران چنار", lat: 35, lng: 51, address: null, city: null, suggestedKind: "restaurant" },
    ]);
    const load = vi.fn(async () => ({ page: "چنار", bio: "رستوران", caption: "", cover: null }));
    const first = Date.now();
    for (const hours of [0, 25]) {
      await enrichShare(db, search, job, load, new Date(first + hours * 3_600_000));
      expect(await items()).toMatchObject([{ query: expect.stringContaining("چنار"), venue: null }]);
    }
    expect(load).toHaveBeenCalledTimes(1);
  },
);

it("uses a public location only to narrow distant map matches without passing it to search", async () => {
  const { db, send, items } = await pairedInbox();
  const close = { name: "کافه چنار", lat: 35.76, lng: 51.38, address: null, city: null, suggestedKind: "cafe" as const };
  const far = { ...close, lat: 29.61, lng: 52.51 };
  const search = createFakeSearch([far, close]);
  const lookup = vi.spyOn(search, "search");
  const load = async () => ({page:"چنار", bio:"کافه", caption:"", location:{lat:35.75,lng:51.39}});
  await enrichShare(db, search, await send(""), load);
  expect(lookup).toHaveBeenCalledWith("چنار", {limit:8});
  expect(await items()).toMatchObject([{venue:{lat:close.lat, lng:close.lng}}]);
  await enrichShare(db, createFakeSearch([far]), await send("دوم"), load);
  await enrichShare(db, createFakeSearch([close, {...close, lat:35.74}]), await send("سوم"), load);
  expect((await items()).filter((row) => row.venue)).toHaveLength(1);
});

it("claims a new share only once even with no image, later visits, and concurrent jobs", async () => {
  const { db, send, items } = await pairedInbox();
  const job = await send("کافه چنار");
  const load = vi.fn(async () => null);
  const search = createFakeSearch([]);
  await Promise.all([enrichShare(db,search,job,load),enrichShare(db,search,job,load)]);
  await enrichShare(db,search,job,load,new Date(Date.now()+90_000_000));
  expect(load).toHaveBeenCalledTimes(1);
  expect(await items()).toMatchObject([{query:"کافه چنار",venue:null}]);
});

it("keeps a queued share with no title visible to background refresh, without spending a credit", async () => {
  const {db,send} = await pairedInbox();
  const job = await send("");
  expect(await readInbox(db,job.owner,true)).toMatchObject([{query:"",pending:true}]);
  await enrichShare(db,createFakeSearch([]),job,async () => {
    expect(await readInbox(db,job.owner,true)).toMatchObject([{pending:true}]);
    return {page:"چنار",bio:"کافه",caption:""};
  },new Date(Date.now()-40_000));
  expect(await readInbox(db,job.owner,true)).toMatchObject([{query:"چنار"}]);
});

it("never falls back to searching an old title after a dismissal during a failed lookup", async () => {
  const {db,send,items} = await pairedInbox();
  const job = await send("کافه نور");
  const provider = createFakeSearch([]);
  const search = vi.spyOn(provider,"search");
  await enrichShare(db,provider,job,async () => {
    await updateInbox(db,job.owner,job.id,null);
    return null;
  });
  expect(await items()).toEqual([]);
  expect(search).not.toHaveBeenCalled();
});
