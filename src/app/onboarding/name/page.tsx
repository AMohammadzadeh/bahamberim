import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Screen } from "@/components/ui";
import { safeNext } from "@/lib/next-url";
import { requireUser } from "@/lib/session";
import { NameForm } from "./name-form";

export const metadata: Metadata = { title: "اسمت چیه؟" };

export default async function NamePage({ searchParams }: PageProps<"/onboarding/name">) {
  const user = await requireUser({ allowNoName: true });
  const next = safeNext((await searchParams).next);
  if (user.name) redirect(next ?? "/lists");
  return (
    <Screen roomy>
      <NameForm next={next} />
    </Screen>
  );
}
