"use server";

import { cookies } from "next/headers";
import { THEME_COOKIE, type Theme, parseTheme } from "@/lib/theme";

/** Saves the theme for this device for a year. Not tied to the account, so it needs no sign-in. */
export async function setThemeAction(theme: Theme): Promise<void> {
  (await cookies()).set(THEME_COOKIE, parseTheme(theme), {
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    httpOnly: true,
  });
}
