import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { BackButton, Screen } from "@/components/ui";
import { config } from "@/lib/config";
import { safeNext, withNext } from "@/lib/next-url";
import { getCurrentUser } from "@/lib/session";
import { PasswordForm } from "./password-form";

export const metadata: Metadata = { title: "ورود با نام کاربری" };

export default async function PasswordSignInPage({ searchParams }: PageProps<"/signin/password">) {
  const params = await searchParams;
  const next = safeNext(params.next);
  if (!config.passwordLogin) redirect(withNext("/signin", next));
  if (await getCurrentUser()) redirect(next ?? "/lists");
  const mode = params.mode === "register" ? "register" : "login";

  return (
    <Screen>
      <div>
        <BackButton href={withNext("/signin", next)} />
      </div>
      <PasswordForm initialMode={mode} next={next} mock={config.mailMode === "mock"} mockCode={config.mockCode} />
    </Screen>
  );
}
