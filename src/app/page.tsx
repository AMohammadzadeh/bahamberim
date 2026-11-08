import { LegalFooter } from "@/components/legal-footer";
import Image from "next/image";
import { redirect } from "next/navigation";
import { Button } from "@/components/ui";
import { fa } from "@/lib/format";
import { getCurrentUser } from "@/lib/session";

/** What a visitor needs to understand the product; every line is checked against what the app does (#29). */
const STEPS = [
  { title: "جاها رو جمع کن", text: "اسم جا رو جست‌وجو کن، لینک نقشه رو بچسبون یا روی نقشه علامت بزن." },
  { title: "لیست رو با هم داشته باشید", text: "با لینک دعوت، بقیه هم عضو لیست می‌شن و همه یه لیست رو می‌بینن." },
  {
    title: "وقتی می‌خواید بیرون برید",
    text: "جاها رو بر اساس دسته‌بندی یا نزدیکی به خودت فیلتر کن. بعد از رفتن، «رفتیم» رو بزن تا یادتون بمونه.",
  },
];

/**
 * Welcome (DESIGN.md, option ن): the illustration fills the screen; a mauve-12 fade from mid-screen down
 * carries white text and a white button. The only screen with white text or a white button. No logo, no app name.
 * Below the first screen, three numbered steps say how it works (owner's pick B, 2026-11-06, #29).
 * Picture: Weave tool «BahamBerim illustration style», neighbourhood v3 (source and tool: design-work/screens.md).
 */
export default async function WelcomePage() {
  const user = await getCurrentUser();
  if (user) redirect("/lists");

  return (
    <>
      <main>
        <div className="relative flex min-h-dvh flex-col justify-end overflow-hidden">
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
          </div>
        </div>

        <section aria-labelledby="how" className="px-4 pt-5">
          <h2 id="how" className="text-[17px] font-semibold">
            چطوری کار می‌کنه؟
          </h2>
          <ol className="mt-1">
            {STEPS.map((step, i) => (
              <li key={step.title} className="group flex items-start gap-2.5">
                <span className="mt-4 grid h-11 w-11 shrink-0 place-items-center rounded-full bg-fill text-[17px] font-semibold" aria-hidden>
                  {fa(i + 1)}
                </span>
                {/* DESIGN.md divider: the hairline runs from the text edge to the screen edge */}
                <div className="-me-4 flex-1 border-b-[0.67px] border-line py-4 pe-4 group-last:border-b-0">
                  <h3 className="text-[17px] font-semibold leading-normal">{step.title}</h3>
                  <p className="text-[15px] leading-7 text-sub">{step.text}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>
      </main>
      <LegalFooter />
    </>
  );
}
