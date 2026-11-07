import Link from "next/link";
import { TELEGRAM_SUPPORT_URL } from "@/lib/telegram";

/**
 * Public policy links, also available before either sign-in method, and the support bot (#193):
 * someone who cannot sign in is the one who most needs it. Profile has its own support row, so it passes support={false}.
 */
export function LegalFooter({ support = true }: { support?: boolean }) {
  const link = "inline-flex min-h-11 items-center underline underline-offset-4";
  return (
    <footer className="bg-page px-4 py-4 text-[13px] text-sub">
      <nav aria-label="لینک‌های پایین صفحه" className="flex flex-wrap justify-center gap-x-6 gap-y-2">
        <Link href="/privacy" className={link}>حریم خصوصی</Link>
        <Link href="/terms" className={link}>شرایط استفاده</Link>
        {support ? (
          <a href={TELEGRAM_SUPPORT_URL} target="_blank" rel="noopener noreferrer" className={link}>
            پشتیبانی
          </a>
        ) : null}
      </nav>
    </footer>
  );
}
