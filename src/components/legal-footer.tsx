import Link from "next/link";

/** Public policy links, also available before either sign-in method. */
export function LegalFooter() {
  return (
    <footer className="bg-page px-4 py-4 text-[13px] text-sub">
      <nav aria-label="حریم خصوصی و شرایط استفاده" className="flex flex-wrap justify-center gap-x-6 gap-y-2">
        <Link href="/privacy" className="inline-flex min-h-11 items-center underline underline-offset-4">حریم خصوصی</Link>
        <Link href="/terms" className="inline-flex min-h-11 items-center underline underline-offset-4">شرایط استفاده</Link>
      </nav>
    </footer>
  );
}
