import { redirect } from "next/navigation";
import { Button, Screen, Spacer, TextLink } from "@/components/ui";
import { getCurrentUser } from "@/lib/session";

const POINTS = [
  { n: "۱", text: "جاهایی که دوست داری بری رو یه‌جا جمع کن", tone: "bg-butter" },
  { n: "۲", text: "با دوستت یا همراهت مشترک ببینیدش", tone: "bg-peach" },
  { n: "۳", text: "وقتی نمی‌دونید کجا برید، ما یکی پیشنهاد می‌دیم", tone: "bg-chip" },
];

export default async function WelcomePage() {
  const user = await getCurrentUser();
  if (user) redirect("/lists");

  return (
    <Screen roomy>
      <div className="flex flex-col items-center gap-3.5 text-center">
        <div className="grid h-[84px] w-[84px] place-items-center rounded-[28px] bg-accent text-[46px] font-bold text-white">ب</div>
        <h1 className="text-[40px] font-bold leading-tight">باهم بریم</h1>
        <p className="text-base leading-7 text-sub">
          جاهایی که می‌خوایم با هم بریم،
          <br />
          دیگه یادمون نمی‌ره
        </p>
      </div>
      <ul className="flex flex-col gap-3 pt-6">
        {POINTS.map((p) => (
          <li key={p.n} className="flex items-center gap-3 rounded-[20px] bg-white px-3.5 py-3 shadow-card">
            <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-full font-bold ${p.tone}`}>{p.n}</span>
            <span className="text-[15px] font-medium leading-7">{p.text}</span>
          </li>
        ))}
      </ul>
      <Spacer />
      <Button href="/signin">شروع کنیم</Button>
      <TextLink href="/signin">قبلاً ثبت‌نام کردم؟ ورود</TextLink>
    </Screen>
  );
}
