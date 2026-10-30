"use client";

import { useEffect } from "react";
import { IconAlert } from "@/components/icons";
import { Button, Screen, Spacer } from "@/components/ui";
import { reportUnexpected } from "@/lib/report-unexpected";

/** Shown when a page fails to load. The cause is unknown here, so no diagnosis and no promise about data (copy pass). */
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
    reportUnexpected(error);
  }, [error]);

  return (
    <Screen center>
      <div className="flex flex-col items-center gap-3 text-center">
        <IconAlert size={32} className="text-sub" />
        <h1 className="text-[22px] font-semibold">مشکلی پیش اومد</h1>
        <p className="text-[15px] leading-7 text-sub">دوباره امتحان کن.</p>
      </div>
      <Spacer />
      <Button onClick={reset}>تلاش دوباره</Button>
    </Screen>
  );
}
