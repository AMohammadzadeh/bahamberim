import type { Metadata } from "next";
import { Button, Screen, Spacer } from "@/components/ui";
import { IconAlert, IconCheck } from "@/components/icons";
import { unsubscribe } from "@/lib/core/unsubscribe";
import { getDb } from "@/lib/db";

export const metadata: Metadata = { title: "خاموش کردن ایمیل" };

/** The link at the bottom of every email: turns that kind of email off, no sign-in needed. */
export default async function UnsubscribePage({ searchParams }: PageProps<"/unsubscribe">) {
  const sp = await searchParams;
  const str = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
  let ok = true;
  try {
    await unsubscribe(await getDb(), str(sp.u), str(sp.kind), str(sp.k));
  } catch {
    ok = false;
  }
  const kind = str(sp.kind);

  return (
    <Screen center>
      <div className="flex flex-col items-center gap-3 text-center">
        <div className={`grid h-24 w-24 place-items-center rounded-[36px] ${ok ? "bg-butter text-accent" : "bg-danger-soft text-danger"}`}>
          {ok ? <IconCheck size={44} strokeWidth={2.4} /> : <IconAlert size={44} />}
        </div>
        <h1 className="text-[22px] font-bold">{ok ? "ایمیل‌ها خاموش شد" : "لینک درست نیست"}</h1>
        <p className="text-[15px] leading-7 text-sub">
          {ok
            ? kind === "reminder"
              ? "دیگه یادآوری آخر هفته برات نمی‌فرستیم. هر وقت خواستی از صفحه‌ی «حساب من» روشنش کن."
              : "دیگه وقتی همراهت جا اضافه کنه ایمیل نمی‌گیری. هر وقت خواستی از صفحه‌ی «حساب من» روشنش کن."
            : "این لینک خراب یا ناقصه. از صفحه‌ی «حساب من» هم می‌تونی ایمیل‌ها رو خاموش کنی."}
        </p>
      </div>
      <Spacer />
      <Button href="/profile">حساب من</Button>
    </Screen>
  );
}
