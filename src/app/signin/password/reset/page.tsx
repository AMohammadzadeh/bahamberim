import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { BackButton, Screen } from "@/components/ui";
import { config } from "@/lib/config";
import { safeNext, withNext } from "@/lib/next-url";
import { getCurrentUser } from "@/lib/session";
import { ResetForm } from "./reset-form";

export const metadata: Metadata = { title: "بازیابی رمز عبور" };

export default async function PasswordResetPage({ searchParams }: PageProps<"/signin/password/reset">) {
  const params = await searchParams;
  const next = safeNext(params.next);
  if (!config.passwordLogin) redirect(withNext("/signin", next));
  if (await getCurrentUser()) redirect(next ?? "/lists");

  return (
    <Screen>
      <div>
        <BackButton href={withNext("/signin/password", next)} />
      </div>
      <ResetForm next={next} mock={config.mailMode === "mock"} mockCode={config.mockCode} />
    </Screen>
  );
}
