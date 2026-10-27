import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Screen } from "@/components/ui";
import { safeNext } from "@/lib/next-url";
import { getCurrentUser } from "@/lib/session";
import { EmailForm } from "./email-form";

export const metadata: Metadata = { title: "ورود" };

export default async function SignInPage({ searchParams }: PageProps<"/signin">) {
  const params = await searchParams;
  const next = safeNext(params.next);
  if (await getCurrentUser()) redirect(next ?? "/lists");
  const email = typeof params.email === "string" ? params.email : "";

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
      <EmailForm initialEmail={email} next={next} />
    </Screen>
  );
}
