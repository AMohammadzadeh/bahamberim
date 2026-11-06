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
    text: "جاها رو بر اساس نوع یا نزدیکی به خودت فیلتر کن. بعد از رفتن، «رفتیم» رو بزن تا یادتون بمونه.",
  },
];

/**
 * Landing (DESIGN.md "Landing", owner's pick ج, 2026-11-06, #29): the illustration as a band at the top, then the
 * lockup, the question, one line and the one action on the page colour; three numbered steps; the action again.
 * Signed-in people go straight to their lists. Picture: Weave tool «BahamBerim illustration style» (design-work/screens.md).
 */
export default async function LandingPage() {
  const user = await getCurrentUser();
  if (user) redirect("/lists");

  return (
    <>
      <main className="pb-2">
        <div className="relative h-[330px] overflow-hidden">
          <Image src="/welcome.webp" alt="" fill preload sizes="430px" className="object-cover" style={{ objectPosition: "38% 40%" }} />
        </div>

        <section className="flex flex-col gap-2.5 px-4 pt-5 pb-4">
          <Image src="/brand/lockup.svg" alt="با هم بریم" width={125} height={26} className="h-[26px] w-auto self-start" />
          <h1 className="mt-2 text-[28px] font-semibold leading-snug">کجا بریم؟</h1>
          <p className="text-[15px] leading-7 text-sub">یه لیست مشترک بساز تا جاهایی که می‌خواید با هم برید یادتون نره.</p>
          <Button href="/signin" className="mt-2">
            شروع کنیم
          </Button>
        </section>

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

        <div className="px-4 pt-5">
          <Button href="/signin">شروع کنیم</Button>
        </div>
      </main>
      <LegalFooter />
    </>
  );
}
