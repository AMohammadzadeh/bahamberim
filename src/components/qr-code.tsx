import { qrPath } from "@/lib/qr";

/**
 * A scannable QR code of `value`, drawn on the page with no network request. Dark modules on a light card in both themes:
 * many phone scanners cannot read an inverted code.
 */
export function QrCode({ value, label }: { value: string; label: string }) {
  const { size, d } = qrPath(value);
  return (
    <div className="rounded-[10px] border border-line bg-qr-paper p-4 text-qr-ink">
      {/* 168 px (Figma Invite frame): about 5 px per module for a production link, easy for a phone held at arm's length */}
      <svg viewBox={`0 0 ${size} ${size}`} width={168} height={168} role="img" aria-label={label} shapeRendering="crispEdges">
        <path d={d} fill="currentColor" />
      </svg>
    </div>
  );
}
