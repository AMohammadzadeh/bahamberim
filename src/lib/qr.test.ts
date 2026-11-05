import jsQR from "jsqr";
import { describe, expect, it } from "vitest";
import { qrPath } from "./qr";

/** Paints the path's rectangles onto a light canvas with a 4-module quiet zone, the way a phone camera would see it. */
function scan(text: string): string | undefined {
  const { size, d } = qrPath(text);
  const scale = 4;
  const quiet = 4;
  const side = (size + quiet * 2) * scale;
  const pixels = new Uint8ClampedArray(side * side * 4).fill(255);
  for (const [, x, y, w] of d.matchAll(/M(\d+) (\d+)h(\d+)v1h-\d+z/g)) {
    for (let py = (Number(y) + quiet) * scale; py < (Number(y) + quiet + 1) * scale; py++) {
      for (let px = (Number(x) + quiet) * scale; px < (Number(x) + Number(w) + quiet) * scale; px++) {
        const i = (py * side + px) * 4;
        pixels[i] = pixels[i + 1] = pixels[i + 2] = 0;
      }
    }
  }
  return jsQR(pixels, side, side)?.data;
}

describe("qrPath", () => {
  it("draws a code that a scanner reads back as the exact invite URL", () => {
    const url = "https://baham-berim.ir/join/Qx7Kp2qZ9vLm3NcR8tYw";
    expect(scan(url)).toBe(url);
  });

  it("draws a different code for a renewed link", () => {
    const before = qrPath("https://baham-berim.ir/join/aaaaaaaaaaaaaaaaaaaaaa");
    const after = qrPath("https://baham-berim.ir/join/bbbbbbbbbbbbbbbbbbbbbb");
    expect(after.d).not.toBe(before.d);
    expect(scan("https://baham-berim.ir/join/bbbbbbbbbbbbbbbbbbbbbb")).toBe("https://baham-berim.ir/join/bbbbbbbbbbbbbbbbbbbbbb");
  });
});
