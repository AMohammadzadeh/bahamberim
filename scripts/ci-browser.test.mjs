import { test } from "node:test";
import assert from "node:assert/strict";
import { browserContainer } from "./ci-browser.mjs";

test("documentation checks need no browser container or dependency resolution", () => {
  assert.equal(browserContainer("docs", {}), null);
});

test("full and unknown classifications use the exact locked browser version", () => {
  for (const kind of ["full", undefined, "unexpected"]) {
    assert.deepEqual(browserContainer(kind, { packages: { "node_modules/playwright-core": { version: "1.64.1" } } }), {
      image: "mcr.microsoft.com/playwright:v1.64.1-noble", options: "--ipc=host",
    });
  }
  for (const version of [undefined, "latest", "^1.64.1", "1.64.1;bad"]) {
    assert.throws(() => browserContainer("full", { packages: { "node_modules/playwright-core": { version } } }), /locked stable/);
  }
});
