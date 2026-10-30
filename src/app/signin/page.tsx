import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { BackButton, Screen } from "@/components/ui";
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
    <Screen>
      <div className="-mx-2">
        <BackButton href="/" />
      </div>
      <h1 className="text-[28px] font-semibold leading-snug">ورود یا ثبت‌نام</h1>
      <EmailForm initialEmail={email} next={next} passwordLogin={config.passwordLogin} />
    </Screen>
  );
}
