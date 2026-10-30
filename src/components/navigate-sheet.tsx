"use client";

import { useState } from "react";
import { IconNavigate } from "./icons";
import { Sheet } from "./sheet";
import { Button, cx } from "./ui";

/**
 * The product gives no directions itself: it hands the place to a navigation app on the phone.
 */
export function NavigateButton({
  name,
  lat,
  lng,
  variant = "secondary",
  className,
}: {
  name: string;
  lat: number;
  lng: number;
  variant?: "primary" | "secondary" | "text";
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const label = encodeURIComponent(name);
  const options = [
    { title: "برنامهٔ نقشهٔ گوشی", hint: "با هر برنامه‌ای که روی گوشیت نصبه (نشان، بلد…)", href: `geo:${lat},${lng}?q=${lat},${lng}(${label})` },
    { title: "گوگل مپ", hint: "باز شدن توی گوگل مپ", href: `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}` },
    { title: "OpenStreetMap", hint: "فقط نمایش مکان روی نقشه", href: `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=17/${lat}/${lng}` },
  ];
  return (
    <>
      {variant === "text" ? (
        <button type="button" onClick={() => setOpen(true)} className={cx("inline-flex items-center gap-1.5 text-[15px] text-ink", className)}>
          <IconNavigate size={20} /> مسیریابی
        </button>
      ) : (
        <Button type="button" variant={variant} className={className} onClick={() => setOpen(true)}>
          <IconNavigate size={20} /> مسیریابی
        </Button>
      )}
      <Sheet open={open} onClose={() => setOpen(false)} title="باز کردن با…">
        <ul className="flex flex-col gap-2.5">
          {options.map((o) => (
            <li key={o.title}>
              <a
                href={o.href}
                target={o.href.startsWith("http") ? "_blank" : undefined}
                rel="noopener noreferrer"
                onClick={() => setOpen(false)}
                className={cx("flex flex-col gap-0.5 rounded-[10px] bg-fill px-4 py-3 active:bg-fill-press")}
              >
                <span className="text-[16px] font-semibold">{o.title}</span>
                <span className="text-xs text-sub">{o.hint}</span>
              </a>
            </li>
          ))}
        </ul>
      </Sheet>
    </>
  );
}
