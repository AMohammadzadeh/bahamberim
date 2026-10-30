import { Screen } from "@/components/ui";

/**
 * Shown while a page loads (DESIGN.md list states): flat grey shapes in the list screen's rhythm,
 * a grey map block and 76 px rows. No spinner, no shimmer.
 */
export default function Loading() {
  return (
    <Screen className="gap-0">
      <div className="skeleton mt-14 h-9 w-1/2" />
      <div className="skeleton mt-2 h-4 w-1/3" />
      <div className="flex gap-2 py-3">
        {[56, 72, 56, 64].map((w, i) => (
          <div key={i} className="skeleton h-9 !rounded-full" style={{ width: w }} />
        ))}
      </div>
      <div className="skeleton h-[170px]" />
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="flex h-[76px] items-center gap-2.5">
          <div className="skeleton h-[60px] w-[60px] shrink-0 !rounded-full" />
          <div className="flex flex-1 flex-col gap-2">
            <div className="skeleton h-4 w-1/2" />
            <div className="skeleton h-3.5 w-1/3" />
          </div>
        </div>
      ))}
      <span className="sr-only" role="status">
        در حال بارگذاری…
      </span>
    </Screen>
  );
}
