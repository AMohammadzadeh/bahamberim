"use client";

import { useSyncExternalStore } from "react";
import { navigationLink } from "@/lib/navigation-link";
import { IconNavigate } from "./icons";
import { buttonClass, cx } from "./ui";

const neverChanges = () => () => {};

/**
 * The product gives no directions itself: it hands the place to the one map option that works on this device.
 * The server cannot know the device, so it renders the link for an unknown one and the browser corrects it after hydration.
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
  const userAgent = useSyncExternalStore(
    neverChanges,
    () => navigator.userAgent,
    () => "",
  );
  const href = navigationLink({ name, lat, lng }, userAgent);
  return (
    <a
      href={href}
      target={href.startsWith("http") ? "_blank" : undefined}
      rel="noopener noreferrer"
      className={variant === "text" ? cx("inline-flex items-center gap-1.5 text-[15px] text-ink", className) : buttonClass(variant, className)}
    >
      <IconNavigate size={20} /> مسیریابی
    </a>
  );
}
