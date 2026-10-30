import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PageHeader, Screen } from "@/components/ui";
import { config } from "@/lib/config";
import { normalizeEmail } from "@/lib/core/auth";
import { safeNext, withNext } from "@/lib/next-url";
import { CodeForm } from "./code-form";

export const metadata: Metadata = { title: "کد تأیید" };

export default async function CodePage({ searchParams }: PageProps<"/signin/code">) {
  const params = await searchParams;
  const next = safeNext(params.next);
  let email: string;
  try {
    email = normalizeEmail(typeof params.email === "string" ? params.email : "");
  } catch {
    redirect(withNext("/signin", next));
  }

  return (
    <Screen>
      <PageHeader title="کد تأیید" backHref={withNext(`/signin?email=${encodeURIComponent(email)}`, next)} />
      <CodeForm email={email} next={next} length={config.codeLength} validMinutes={config.codeTtlMinutes} mock={config.mailMode === "mock"} mockCode={config.mockCode} />
    </Screen>
  );
}
