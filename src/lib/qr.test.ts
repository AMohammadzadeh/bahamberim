import jsQR from "jsqr";
import { describe, expect, it } from "vitest";
import { qrPath } from "./qr";

/**
 * Paints the path's rectangles onto a light canvas, the way a phone camera sees the invite card. The quiet zone is the
 * card's 16 px padding: about three modules for a production link (33 modules in 168 px), below the four the standard asks.
 */
function scan(text: string): string | undefined {
  const { size, d } = qrPath(text);
  const scale = 4;
  const quiet = 3;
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
  // invite tokens are 16 random bytes in base64url: 22 characters
  it("draws a code that a scanner reads back as the exact invite URL", () => {
    const url = "https://baham-berim.ir/join/Qx7Kp2qZ9vLm3NcR8tYw_-";
    expect(qrPath(url).size).toBe(33);
    expect(scan(url)).toBe(url);
  });

  it("draws a different code for a renewed link", () => {
    const old = "https://baham-berim.ir/join/aaaaaaaaaaaaaaaaaaaaaa";
    const renewed = "https://baham-berim.ir/join/bbbbbbbbbbbbbbbbbbbbbb";
    expect(qrPath(renewed).d).not.toBe(qrPath(old).d);
    expect(scan(renewed)).toBe(renewed);
  });
});
