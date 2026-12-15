import { createHmac } from "node:crypto";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { readImport, startImport } from "@/lib/instagram-import";
import { getDb } from "@/lib/db";
import { beginPairing, invite, readInbox, setPilot, updateInbox, disconnect } from "@/lib/core/inbox";
import { newWorld } from "@/lib/core/test-helpers";
import { POST } from "./route";

vi.mock("@/lib/db", () => ({ getDb: vi.fn() }));
const deferred = vi.hoisted(() => [] as (() => Promise<void>)[]);
vi.mock("next/server", () => ({ after: (task: () => Promise<void>) => deferred.push(task) }));

const account = "trial-account";
const secret = "synthetic-secret";
const now = 1_800_000_000;
const output = () => vi.spyOn(console, "log").mockImplementation(() => {});

function signed({ raw, timestamp = String(now) }: { raw: string; timestamp?: string }) {
  const digest = createHmac("sha256", secret).update(timestamp + ".").update(raw).digest("hex");
  return new Request("https://example.test/api/webhooks/boxapi", {
    method: "POST",
    body: raw,
    headers: {
      "content-type": "application/json",
      "x-boxapi-timestamp": timestamp,
      "x-boxapi-signature": "sha256=" + digest,
    },
  });
}

beforeEach(async () => {
  vi.mocked(getDb).mockResolvedValue((await newWorld()).db);
  vi.stubEnv("BOXAPI_DATA_TRIAL", "0");
  vi.stubEnv("BOXAPI_WEBHOOK_SECRET", secret);
  vi.stubEnv("BOXAPI_ACCOUNT_ID", account);
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(now * 1000);
});

afterEach(() => {
  deferred.length = 0;
  vi.unstubAllGlobals();
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

it.each(["BOXAPI_WEBHOOK_SECRET", "BOXAPI_ACCOUNT_ID"])("stays disabled without %s", async (setting) => {
  vi.stubEnv(setting, " ");
  expect((await POST(signed({ raw: "{}" }))).status).toBe(404);
});

it("authenticates before parsing malformed data", async () => {
  const bad = signed({ raw: "invalid" });
  bad.headers.delete("x-boxapi-signature");
  expect((await POST(bad)).status).toBe(401);
  expect((await POST(signed({ raw: "invalid" }))).status).toBe(400);
});

it("rejects altered bytes, invalid headers and deliveries outside the five-minute window", async () => {
  const valid = signed({ raw: '{ "title": "کافه" }' });
  const changed = new Request(valid.url, { method: "POST", headers: valid.headers, body: '{"title":"کافه"}' });
  expect((await POST(changed)).status).toBe(401);
  for (const timestamp of ["", "NaN", String(now - 301), String(now + 301)]) {
    expect((await POST(signed({ raw: "{}", timestamp }))).status).toBe(401);
  }
  for (const value of ["sha256=bad", "sha256=" + "0".repeat(64)]) {
    valid.headers.set("x-boxapi-signature", value);
    expect((await POST(valid.clone())).status).toBe(401);
  }
});

it("limits actual bytes even without Content-Length", async () => {
  const headers = signed({ raw: "{}" }).headers;
  const body = new ReadableStream({
    start(controller) {
      controller.enqueue(new Uint8Array(64 * 1024));
      controller.enqueue(new Uint8Array(1));
      controller.close();
    },
  });
  const init = { method: "POST", headers, body, duplex: "half" };
  expect((await POST(new Request("https://example.test", init))).status).toBe(413);
});

const reel = {
  type: "ig_reel",
  payload: { title: "کافه خصوصی", url: "https://www.instagram.com/reel/Example123/?igsh=private", reel_video_id: "video-private" },
};
const direct = { sender: { id: "private-person" }, message: { mid: "private-mid", attachments: [reel] } };
function delivery({ id, data, ...fields }: {
  id: string; data: unknown; account_id?: string; event_type?: string; timestamp?: string;
}) {
  const { timestamp, ...overrides } = fields;
  const event = { event_id: id, event_type: "messaging", account_id: account, data, ...overrides };
  return signed({ raw: JSON.stringify(event, null, 2), timestamp });
}

it("reports only numeric counts for a signed direct Reel, with no message data in the response or logs", async () => {
  const log = output();
  const response = await POST(delivery({ id: "private-event", data: direct }));
  expect(response.status).toBe(200);
  expect(await response.text()).toBe("");
  expect(log).toHaveBeenCalledTimes(1);
  expect(JSON.parse(log.mock.calls[0][0])).toEqual({
    level: "info", time: expect.any(String), message: "BoxAPI share trial",
    requestId: null, route: null,
    fields: { events: 1, retries: 0, reels: 1, posts: 0, links: 1, titles: 1 },
  });
});

const echo = { message: { ...direct.message, is_echo: true } };
it("acknowledges but excludes other accounts, unrelated events, echoes and unsupported media", async () => {
  const log = output();
  for (const request of [
    delivery({ id: "other", data: direct, account_id: "another-account" }),
    delivery({ id: "comment", data: direct, event_type: "comments" }),
    delivery({ id: "echo", data: echo }),
    delivery({ id: "text", data: { message: { text: "private" } } }),
    delivery({ id: "file", data: { message: { attachments: [{ type: "file", payload: reel.payload }] } } }),
  ]) expect((await POST(request)).status).toBe(200);
  expect(log).not.toHaveBeenCalled();
});

it("counts each batch once and separates missing metadata, invalid links and private URLs", async () => {
  const log = output();
  const attachments = [
    { type: "ig_post", payload: { url: "https://instagram.com/p/a-b_C/", title: null } },
    { type: "ig_reel", payload: { title: "  " } },
    { type: "ig_reel", payload: { url: "https://www.instagram.com.fake.test/reel/A/" } },
    { type: "ig_post", payload: { url: "https://instagram.com/accounts/login/" } },
    { type: "ig_post", payload: { url: "not a URL", title: "A" } },
    null,
  ];
  const messaging = [direct, echo, {}, { message: { attachments } }];
  expect((await POST(delivery({ id: "batch", data: { messaging } }))).status).toBe(200);
  expect(log).toHaveBeenCalledTimes(1);
  expect(JSON.parse(log.mock.calls[0][0]).fields).toEqual({
    events: 1, retries: 0, reels: 3, posts: 3, links: 2, titles: 2,
  });
});

it("deduplicates retries using the signed event ID, then expires the entry", async () => {
  const log = output();
  const first = delivery({ id: "retry", data: direct });
  const retry = delivery({ id: "retry", data: direct });
  retry.headers.set("x-boxapi-event-id", "unsigned-replacement");
  await Promise.all([POST(first), POST(retry)]);
  expect(log.mock.calls.map(([line]) => JSON.parse(line).fields)).toEqual([
    { events: 1, retries: 0, reels: 1, posts: 0, links: 1, titles: 1 },
    { events: 0, retries: 1, reels: 0, posts: 0, links: 0, titles: 0 },
  ]);
  vi.setSystemTime((now + 601) * 1000);
  const fresh = delivery({ id: "retry", data: direct, timestamp: String(now + 601) });
  await POST(fresh);
  expect(JSON.parse(log.mock.calls[2][0]).fields.events).toBe(1);
});

it("pairs a code with one sender, reads only the next venue and rejects replay across lists", async () => {
  const log = output();
  vi.stubEnv("BOXAPI_VENUE_IMPORT", "1");
  const session = startImport({ owner: "owner", list: "list" });
  if (!session) throw Error("Session unavailable");
  const { code, key } = session;
  const read = () => readImport({ owner: "owner", list: "list", key });
  const pair = { sender: direct.sender, timestamp: Date.now(), message: { text: code, attachments: [reel] } };
  const shared = { ...direct, timestamp: Date.now() + 1 };
  await POST(delivery({ id: "spoof", account_id: "other", data: pair }));
  expect(read().status).toBe("waiting");
  await POST(delivery({ id: "code", data: { messaging: [pair] } }));
  expect(read().status).toBe("paired");
  expect(readImport({ owner: "someone", list: "list", key }).status).toBe("expired");
  expect(readImport({ owner: "owner", list: "other", key }).status).toBe("expired");
  await POST(delivery({ id: "unrelated", data: { messaging: [
    { ...shared, sender: { id: "someone-else" } },
    { ...shared, message: { ...shared.message, is_echo: true } },
    { ...shared, timestamp: Date.now() - 1 },
    { ...shared, timestamp: Date.now() },
  ] } }));
  expect(read().status).toBe("paired");
  await POST(delivery({ id: "import", data: shared }));
  const first = read();
  expect(first).toEqual({ status: "ready", query: "کافه خصوصی" });
  expect(read()).toEqual(first);
  const next = startImport({ owner: "owner", list: "list" });
  if (!next) throw Error("Session unavailable");
  await POST(delivery({ id: "code2", data: { ...pair, timestamp: Date.now() + 2, message: { text: next.code } } }));
  await POST(delivery({ id: "import", data: shared }));
  expect(readImport({ owner: "owner", list: "list", key: next.key }).status).toBe("paired");
  vi.setSystemTime((now + 301) * 1000);
  expect(readImport({ owner: "owner", list: "list", key: next.key }).status).toBe("expired");
  for (const value of [code, "private-person", "کافه خصوصی", "Example123"]) {
    expect(JSON.stringify(log.mock.calls)).not.toContain(value);
  }
});


it("imports a signed pair and share once, with the prototype off and no DM text in logs", async () => {
  const log = output();
  const { db, ali } = await newWorld();
  vi.mocked(getDb).mockResolvedValue(db);
  await setPilot(db, true);
  await invite(db, ali, true);
  const code = await beginPairing(db, ali);
  const pair = { sender: direct.sender, timestamp: Date.now(), message: { text: code } };
  const shared = { ...direct, timestamp: Date.now() + 1, message: { ...direct.message,
    attachments: [{...reel, payload: { ...reel.payload, title: "" }}] } };
  await POST(delivery({ id: "pair-beta", data: pair }));
  await POST(delivery({ id: "beta", data: shared }));
  await POST(delivery({ id: "retry-beta", data: shared }));
  expect(await readInbox(db, ali)).toMatchObject([{ url: "https://www.instagram.com/reel/Example123/", query: "" }]);
  expect(JSON.stringify(log.mock.calls)).not.toMatch(/Example123|private-person|BBI-/);
});

it("enriches only a new paired delivery after acknowledgement using a dedicated free token", async () => {
  const log = output();
  const { db, ali } = await newWorld();
  vi.mocked(getDb).mockResolvedValue(db);
  vi.stubEnv("BOXAPI_DATA_TRIAL", "1");
  vi.stubEnv("BOXAPI_DATA_TOKEN", "trial-only");
  vi.stubEnv("PLACE_SEARCH_URL", "fake");
  const fetcher = vi.fn()
    .mockResolvedValueOnce(Response.json({ request_used:9, request_limit:10, request_left:1,
      plan_expiration:"2026-12-25 13:16:43", server_time:"2026-12-15 12:00:00" }))
    .mockResolvedValueOnce(Response.json({status:"done",response:{status_code:200,body:{items:[{
      code:"Example123", user:{username:"test.cafe",full_name:"چنار",is_private:false,biography:"کافه"},
      caption:{text:"test caption"},
    }]}}}));
  vi.stubGlobal("fetch", fetcher);
  await setPilot(db, true);
  await invite(db, ali, true);
  const code = await beginPairing(db, ali);
  const pair = {sender:direct.sender,timestamp:Date.now(),message:{text:code}};
  const data = {...direct, timestamp:Date.now()+1, message:{...direct.message,
    attachments:[{...reel,payload:{...reel.payload,title:""}}]}};
  await POST(delivery({id:"unpaired", data}));
  await POST(delivery({id:"pair-data", data:pair}));
  expect((await POST(delivery({id:"data", data}))).status).toBe(200);
  await POST(delivery({id:"retry-data", data}));
  expect(await readInbox(db,ali)).toMatchObject([{query:""}]);
  expect(fetcher).not.toHaveBeenCalled();
  expect(deferred).toHaveLength(1);
  await deferred[0]();
  expect(await readInbox(db,ali)).toMatchObject([{query:"چنار",cover:null}]);
  expect(fetcher).toHaveBeenCalledTimes(2);
  expect(fetcher.mock.calls[1][1].body).toBe(JSON.stringify({shortcode:"Example123"}));
  expect(JSON.stringify(log.mock.calls)).not.toMatch(/Example123|private-person|test.cafe|trial-only|test caption/);
});

it.each(["dismiss", "resolve", "disconnect"] as const)(
  "does not send the post after %s while BoxAPI checks the allowance",
  async (action) => {
    output();
    const {db, ali} = await newWorld();
    vi.mocked(getDb).mockResolvedValue(db);
    vi.stubEnv("BOXAPI_DATA_TRIAL", "1");
    vi.stubEnv("BOXAPI_DATA_TOKEN", "trial-only");
    vi.stubEnv("PLACE_SEARCH_URL", "fake");
    await setPilot(db, true);
    await invite(db, ali, true);
    const code = await beginPairing(db, ali);
    await POST(delivery({id:"pair",data:{sender:direct.sender,timestamp:Date.now(),message:{text:code}}}));
    await POST(delivery({id:"stale",data:{...direct,timestamp:Date.now()+1}}));
    const [item] = await readInbox(db, ali);
    const fetcher = vi.fn().mockImplementationOnce(async () => {
      if (action === "disconnect") await disconnect(db,ali);
      else await updateInbox(db,ali,item.id,action === "dismiss" ? null : {
        name:"انتخاب من", city:null, address:null, lat:null, lng:null, kind:null,
      });
      return Response.json({request_limit:10,request_used:7,request_left:3,
        plan_expiration:"2026-12-25 13:16:43",server_time:"2026-12-15 12:00:00"});
    });
    vi.stubGlobal("fetch",fetcher);
    await deferred[0]();
    expect(fetcher).toHaveBeenCalledTimes(1);
    const items = await readInbox(db,ali);
    if (action === "dismiss") expect(items).toEqual([]);
    else expect(items[0].venue?.name).toBe(action === "resolve" ? "انتخاب من" : undefined);
  },
);
