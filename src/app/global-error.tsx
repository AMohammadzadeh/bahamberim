"use client";

/** Last resort when even the page frame fails; keeps its own minimal styling. */
export default function GlobalError({ reset }: { error: Error; reset: () => void }) {
  return (
    <html lang="fa" dir="rtl">
      <body style={{ background: "#fff4e8", color: "#2b1b14", fontFamily: "system-ui, sans-serif", textAlign: "center", padding: "4rem 1.5rem" }}>
        <h1 style={{ fontSize: "1.5rem" }}>مشکلی پیش اومد</h1>
        <p style={{ color: "#8a7366" }}>صفحه رو دوباره باز کن.</p>
        <button
          onClick={reset}
          style={{ marginTop: "1.5rem", background: "#e8553d", color: "white", border: 0, borderRadius: 999, padding: "0.9rem 2rem", fontSize: "1rem" }}
        >
          تلاش دوباره
        </button>
      </body>
    </html>
  );
}
