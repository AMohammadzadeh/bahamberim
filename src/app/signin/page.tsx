import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { BrandMark } from "@/components/brand-mark";
import { Screen } from "@/components/ui";
import { config } from "@/lib/config";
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
        <BrandMark />
        <h1 className="text-[40px] font-bold leading-tight">باهم بریم</h1>
        <p className="text-base leading-7 text-sub">
          جاهایی که می‌خوایم با هم بریم،
          <br />
          دیگه یادمون نمی‌ره
        </p>
      </div>
      <EmailForm initialEmail={email} next={next} passwordLogin={config.passwordLogin} />
    </Screen>
  );
}
