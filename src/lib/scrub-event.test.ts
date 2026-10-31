import { describe, expect, it } from "vitest";
import { scrubEvent } from "./scrub-event";

const email = "sara.ahmadi@example.com";
const phone = "09121234567";
const password = "correct-horse-battery";
const signInCode = "48213";
const sessionToken = "4f9a1c7be2d84a06b3f15c9e7d20a8614f9a1c7be2d84a06b3f15c9e7d20a861";
const inviteToken = "Zx81kLmQ2pTr";
const secrets = [email, phone, password, signInCode, sessionToken, inviteToken];

function expectNoSecrets(value: unknown) {
  const sent = JSON.stringify(value);
  for (const secret of secrets) expect(sent).not.toContain(secret);
}

describe("scrubEvent", () => {
  it.each([
    ["an email", `could not send to ${email}`],
    ["an Iranian phone number", `sms failed for ${phone}`],
    ["a phone number with a country code", "sms failed for +98 912 123 4567"],
    ["a phone number in Persian digits", "پیامک به ۰۹۱۲۱۲۳۴۵۶۷ نرسید"],
    ["a password", `login body password=${password}`],
    ["a quoted password", `{"password":"${password}"}`],
    ["a double-quoted password with spaces", `password="blue tulip meadow"`],
    ["a single-quoted password with spaces", `password='blue tulip meadow'`],
    ["a password with an escaped quote", `password="blue \\" tulip meadow"`],
    ["a password quoted inside a JSON string", `{\\"password\\":\\"blue tulip meadow\\"}`],
    ["a quoted password that was cut off", `password="blue tulip meadow`],
    ["an unquoted password with spaces", `password: blue tulip meadow`],
    ["an unquoted password with punctuation", `password=blue,tulip;meadow`],
    ["a sign-in code", `wrong code ${signInCode}`],
    ["a sign-in code field", `{"code":"${signInCode}"}`],
    ["a session token", `no session for ${sessionToken}`],
    ["an invite link", `failed on https://baham-berim.ir/join/${inviteToken}`],
    ["a query-string token", `failed on /unsubscribe?u=7&t=${inviteToken}`],
    ["a cookie", `Cookie: bb_session=${sessionToken}; theme=dark`],
    ["an auth header", `Authorization: Bearer ${inviteToken}`],
    ["query parameters echoed by the database driver", `Failed query: insert into users values ($1,$2)\nparams: ${password},${signInCode}`],
  ])("removes %s from an error message", (_name, message) => {
    const scrubbed = scrubEvent({ exception: { values: [{ type: "Error", value: message }] } });
    const value = scrubbed.exception?.values?.[0].value;
    expect(value).toContain("[Filtered]");
    expectNoSecrets(value);
    expect(value).not.toMatch(/912|۹۱۲|tulip|meadow/);
  });

  it("removes the request's cookies, headers, body and query string, and keeps a scrubbed url", () => {
    const scrubbed = scrubEvent({
      request: {
        method: "POST",
        url: `https://baham-berim.ir/join/${inviteToken}?code=${signInCode}`,
        cookies: { bb_session: sessionToken },
        headers: { authorization: `Bearer ${sessionToken}`, cookie: `bb_session=${sessionToken}` },
        data: { email, password },
        query_string: `code=${signInCode}`,
      },
    });
    expect(scrubbed.request).toEqual({ method: "POST", url: "https://baham-berim.ir/join/[Filtered]?[Filtered]" });
  });

  it("removes the user entirely", () => {
    const scrubbed = scrubEvent({ user: { id: "7", email, ip_address: "5.6.7.8" } });
    expect(scrubbed.user).toBeUndefined();
  });

  it("removes sensitive fields wherever they are nested, including breadcrumbs and linked causes", () => {
    const scrubbed = scrubEvent({
      extra: { body: { password, otp: signInCode, profile: { email, phone }, session: sessionToken, inviteToken } },
      contexts: { form: { code: signInCode } },
      tags: { to: email },
      breadcrumbs: [
        { category: "fetch", data: { url: `/join/${inviteToken}` } },
        { category: "console", message: `signed in as ${email}` },
      ],
      exception: { values: [{ type: "Error", value: `Key (email)=(${email}) already exists` }, { type: "Error", value: "outer" }] },
    });
    expectNoSecrets(scrubbed);
  });

  it("keeps the stack trace and the error's type untouched", () => {
    const frame = { filename: "/_next/static/chunks/0abc1234def56789abc1234def56789ab.js", function: "submit", lineno: 12 };
    const scrubbed = scrubEvent({ exception: { values: [{ type: "TypeError", value: "x is not a function", stacktrace: { frames: [frame] } }] } });
    expect(scrubbed.exception?.values?.[0]).toEqual({ type: "TypeError", value: "x is not a function", stacktrace: { frames: [frame] } });
  });

  it("removes local variables and source lines from stack frames", () => {
    const scrubbed = scrubEvent({ exception: { values: [{ stacktrace: { frames: [{ function: "f", vars: { password }, pre_context: [password], context_line: password, post_context: [password] }] } }] } });
    expect(scrubbed.exception?.values?.[0].stacktrace?.frames?.[0]).toEqual({ function: "f" });
  });

  it("keeps the SDK's identifiers, which look like tokens", () => {
    const id = "0123456789abcdef0123456789abcdef";
    const scrubbed = scrubEvent({ event_id: id, contexts: { trace: { trace_id: id, span_id: "0123456789abcdef" } } });
    expect(scrubbed.event_id).toBe(id);
    expect(scrubbed.contexts?.trace?.trace_id).toBe(id);
  });

  it("gives SDK field names no exception outside the places the SDK writes them", () => {
    const id = "0123456789abcdef0123456789abcdef";
    const scrubbed = scrubEvent({
      extra: { nested: { sdk: { note: email }, modules: { note: email }, debug_meta: { note: email }, event_id: sessionToken, trace_id: sessionToken } },
      contexts: { trace: { trace_id: id, span_id: "0123456789abcdef", data: { note: email } } },
      debug_meta: { images: [{ type: "sourcemap", code_file: `/join/${inviteToken}`, debug_id: "x" }] },
    });
    expectNoSecrets(scrubbed);
    expect(scrubbed.contexts?.trace?.trace_id).toBe(id);
  });

  it("does not keep a personal value written where an SDK identifier goes", () => {
    expectNoSecrets(scrubEvent({ event_id: email, contexts: { trace: { trace_id: email, span_id: "x" } } }));
  });

  it("removes personal data from field names", () => {
    expectNoSecrets(scrubEvent({ extra: { [email]: 1 } }));
  });

  it("scrubs a frame's fields and keeps its position", () => {
    const frame = { filename: `https://baham-berim.ir/join/${inviteToken}/fail.js?code=${signInCode}`, abs_path: `/home/${email}/fail.js`, function: "submit", lineno: 12, colno: 8, in_app: true };
    const scrubbed = scrubEvent({ threads: { values: [{ stacktrace: { frames: [frame] } }] }, exception: { values: [{ stacktrace: { frames: [frame] } }] } });
    expectNoSecrets(scrubbed);
    expect(scrubbed.exception?.values?.[0].stacktrace?.frames?.[0]).toMatchObject({ function: "submit", lineno: 12, colno: 8, in_app: true });
  });

  it.each([
    ["frames that are not a list", { frames: "not-an-array" }],
    ["frames that are not objects", { frames: [null, 7, email] }],
    ["a stacktrace that is not an object", email],
    ["an empty stacktrace", null],
  ])("does not crash on %s", (_name, stacktrace) => {
    expectNoSecrets(scrubEvent({ extra: { stacktrace } }));
  });

  it("does not hang or crash on a circular value", () => {
    const loop: Record<string, unknown> = { note: email };
    loop.self = loop;
    expectNoSecrets(scrubEvent({ extra: { loop } }));
  });
});
