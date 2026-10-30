import Image from "next/image";
import { redirect } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui";
import { getCurrentUser } from "@/lib/session";

/**
 * Welcome (DESIGN.md, option ن): the illustration fills the screen; a mauve-12 fade from mid-screen down
 * carries white text and a white button. The only screen with white text or a white button. No logo, no app name.
 * Picture: Weave tool «BahamBerim illustration style», neighbourhood v3 (source and tool: design-work/screens.md).
 */
export default async function WelcomePage() {
  const user = await getCurrentUser();
  if (user) redirect("/lists");

  return (
    <main className="relative flex min-h-dvh flex-col justify-end overflow-hidden">
      <Image src="/welcome.webp" alt="" fill preload sizes="430px" className="object-cover" style={{ objectPosition: "38% 50%" }} />
      <div
        className="absolute inset-0"
        style={{ background: "linear-gradient(rgb(33 31 38 / 0) 45%, rgb(33 31 38 / 0.88) 78%)" }}
        aria-hidden
      />
      <div className="relative flex flex-col gap-3.5 px-4 pb-[max(2.5rem,env(safe-area-inset-bottom))] text-white">
        <h1 className="text-[28px] font-semibold leading-snug">کجا بریم؟</h1>
        <p className="text-[15px] leading-6">یه لیست مشترک بساز تا جاهایی که می‌خواید با هم برید یادتون نره.</p>
        <Button href="/signin" variant="light" className="mt-1">
          شروع کنیم
        </Button>
        <Link href="/signin" className="py-1 text-center text-[15px]">
          حساب داری؟ وارد شو
        </Link>
      </div>
    </main>
  );
}
