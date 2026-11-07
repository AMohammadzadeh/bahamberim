import type { Metadata } from "next";
import Link from "next/link";
import { IconChevronLeft } from "@/components/icons";
import { Avatar, PageHeader, Screen } from "@/components/ui";
import { listsForUser } from "@/lib/core/lists";
import { getDb } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { listScale } from "@/lib/type-colors";

export const metadata: Metadata = { title: "دسته‌بندی‌ها" };

/** Place types belong to a list; with more than one list, the account's «دسته‌بندی‌ها» row asks which. */
export default async function ProfileTypesPage() {
  const user = await requireUser();
  const lists = await listsForUser(await getDb(), user.id);
  return (
    <Screen className="gap-0">
      <PageHeader title="دسته‌بندی‌ها" backHref="/profile" />
      <h2 className="pt-4 pb-1 text-[13px] text-sub">دسته‌بندی‌های کدوم لیست؟</h2>
      <ul>
        {lists.map((list, i) => (
          <li key={list.id}>
            <Link href={`/l/${list.id}/types`} className="flex items-center gap-3 active:bg-fill">
              <Avatar name={list.name} size={40} scale={listScale(i)} />
              <span className="flex flex-1 items-center justify-between border-b-[0.67px] border-line py-3">
                <span className="text-[17px]">{list.name}</span>
                <IconChevronLeft size={18} className="text-sub" />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </Screen>
  );
}
