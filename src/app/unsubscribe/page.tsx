import type { Metadata } from "next";
import { Button, Screen, Spacer } from "@/components/ui";
import { IconAlert, IconCheck } from "@/components/icons";
import { unsubscribe } from "@/lib/core/unsubscribe";
import { getDb } from "@/lib/db";

export const metadata: Metadata = { title: "خاموش کردن ایمیل" };

const COPY: Record<string, { title: string; text: string }> = {
  reminder: { title: "ایمیل یادآوری خاموش شد", text: "دیگه ایمیل یادآوری هفتگی برات نمی‌فرستیم." },
  added: { title: "ایمیل جای جدید خاموش شد", text: "دیگه وقتی کسی جا اضافه کنه ایمیل نمی‌گیری." },
  removed: { title: "ایمیل حذف جا خاموش شد", text: "دیگه وقتی کسی جایی رو حذف کنه ایمیل نمی‌گیری." },
  status: { title: "ایمیل «رفتیم» خاموش شد", text: "دیگه وقتی کسی «رفتیم» رو ثبت کنه یا جایی رو به نرفته‌ها برگردونه ایمیل نمی‌گیری." },
};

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
        {ok ? <IconCheck size={32} className="text-ok" /> : <IconAlert size={32} className="text-danger" />}
        <h1 className="text-[22px] font-semibold">{ok ? (COPY[kind] ?? COPY.added).title : "این لینک درست نیست"}</h1>
        <p className="text-[15px] leading-7 text-sub">
          {ok ? `${(COPY[kind] ?? COPY.added).text} هر وقت خواستی از صفحهٔ «حساب من» روشنش کن.` : "این لینک خراب یا ناقصه. از صفحهٔ «حساب من» هم می‌تونی ایمیل‌ها رو خاموش کنی."}
        </p>
      </div>
      <Spacer />
      <Button href="/profile">حساب من</Button>
    </Screen>
  );
}
