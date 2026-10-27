"use client";

import { useEffect } from "react";
import { IconAlert } from "@/components/icons";
import { Button, Screen, Spacer } from "@/components/ui";

/** Shown when a page fails to load (for example the server can't be reached). Figma screen 27. */
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <Screen center>
      <div className="flex flex-col items-center gap-3 text-center">
        <div className="grid h-24 w-24 place-items-center rounded-[36px] bg-danger-soft text-danger">
          <IconAlert size={44} />
        </div>
        <h1 className="text-[22px] font-bold">به سرور وصل نشدیم</h1>
        <p className="text-[15px] leading-7 text-sub">اینترنتت رو چک کن و دوباره امتحان کن. چیزی از جاهات پاک نشده.</p>
      </div>
      <Spacer />
      <Button onClick={reset}>تلاش دوباره</Button>
    </Screen>
  );
}
