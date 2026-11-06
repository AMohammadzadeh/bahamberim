import { encode } from "uqr";

/**
 * A QR code for `text` as one SVG path: one unit per module, dark modules only, each row's runs merged into one rectangle.
 * No quiet zone; the caller leaves at least two modules of light space around it.
 */
export function qrPath(text: string): { size: number; d: string } {
  const { size, data } = encode(text, { ecc: "M", border: 0 });
  let d = "";
  data.forEach((row, y) => {
    for (let x = 0; x < size; ) {
      if (!row[x]) {
        x++;
        continue;
      }
      let end = x;
      while (end < size && row[end]) end++;
      d += `M${x} ${y}h${end - x}v1h${x - end}z`;
      x = end;
    }
  });
  return { size, d };
}
