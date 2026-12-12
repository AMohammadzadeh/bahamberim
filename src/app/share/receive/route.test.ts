import { expect, it } from "vitest";
import { POST } from "./route";

it("handles form bodies without Content-Length and keeps oversized shares out of the redirect", async () => {
  const receive = (padding: string) => POST(new Request("https://example.test/share/receive", {
    method: "POST",
    body: new URLSearchParams({ text: "https://instagram.com/reel/xyz/?igsh=abc", title: padding }),
  }));
  const ok = await receive("");
  expect(ok.status).toBe(303);
  expect(ok.headers.get("location")).toBe("/share?url=https%3A%2F%2Fwww.instagram.com%2Freel%2Fxyz%2F");
  const large = await receive("a".repeat(65536));
  expect(large.headers.get("location")).toBe("/share?invalid=1");
});
