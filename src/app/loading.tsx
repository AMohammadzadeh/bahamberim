import { Screen } from "@/components/ui";

/** Shown while a page loads: soft placeholder blocks in the shape of the app's cards. */
export default function Loading() {
  return (
    <Screen>
      <div className="skeleton h-12 w-2/3 !rounded-2xl" />
      <div className="flex gap-2">
        <div className="skeleton h-10 w-10 !rounded-full" />
        <div className="skeleton h-10 w-20 !rounded-full" />
        <div className="skeleton h-10 w-24 !rounded-full" />
      </div>
      {[0, 1, 2].map((i) => (
        <div key={i} className="skeleton h-[100px]" />
      ))}
      <span className="sr-only" role="status">
        در حال بارگذاری…
      </span>
    </Screen>
  );
}
