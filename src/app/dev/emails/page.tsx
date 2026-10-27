import { desc } from "drizzle-orm";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Card, PageHeader, Screen } from "@/components/ui";
import { config } from "@/lib/config";
import { getDb } from "@/lib/db";
import { emails } from "@/lib/db/schema";

export const metadata = { title: "ایمیل‌های آزمایشی" };

/**
 * Development only: the emails the mock mail system "sent". It shows everyone's emails, so it
 * does not exist when real mail is on, nor in a production build unless DEV_PAGES=1 is set
 * (the automated tests set it).
 */
export default async function DevEmailsPage() {
  await connection(); // read the database on every request, never at build time
  const hidden = process.env.NODE_ENV === "production" && process.env.DEV_PAGES !== "1";
  if (config.mailMode !== "mock" || hidden) notFound();
  const rows = await (await getDb()).select().from(emails).orderBy(desc(emails.createdAt)).limit(50);

  return (
    <Screen>
      <PageHeader title="ایمیل‌های آزمایشی" backHref="/" subtitle="چیزی واقعاً فرستاده نمی‌شه؛ همه‌ی ایمیل‌ها اینجا جمع می‌شن." />
      {rows.length === 0 ? <p className="py-6 text-center text-sm text-sub">هنوز ایمیلی فرستاده نشده.</p> : null}
      <ul className="flex flex-col gap-3">
        {rows.map((m) => (
          <li key={m.id}>
            <Card className="flex flex-col gap-1.5 p-4">
              <p dir="ltr" className="text-start text-xs text-sub">
                → {m.to} · {m.kind}
              </p>
              <p className="text-[15px] font-bold">{m.subject}</p>
              <p className="whitespace-pre-line break-words text-sm leading-6 text-chip-ink">{m.body}</p>
            </Card>
          </li>
        ))}
      </ul>
    </Screen>
  );
}
