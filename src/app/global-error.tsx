"use client";

import { useEffect } from "react";
import { reportUnexpected } from "@/lib/report-unexpected";

/** Last resort when even the page frame fails; keeps its own minimal styling (light Radix values from DESIGN.md). */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
    reportUnexpected(error);
  }, [error]);

  return (
    <html lang="fa" dir="rtl">
      <body style={{ background: "#fdfcfd", color: "#211f26", fontFamily: "system-ui, sans-serif", textAlign: "center", padding: "4rem 1.5rem" }}>
        <h1 style={{ fontSize: "1.5rem" }}>مشکلی پیش اومد</h1>
        <p style={{ color: "#65636d" }}>دوباره امتحان کن.</p>
        <button
          onClick={reset}
          style={{ marginTop: "1.5rem", background: "transparent", color: "#d13415", border: "1.5px solid #d13415", borderRadius: 10, padding: "0.9rem 2rem", fontSize: "1rem" }}
        >
          تلاش دوباره
        </button>
      </body>
    </html>
  );
}
