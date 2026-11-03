import type { Metadata } from "next";
import Link from "next/link";
import { AppTabs } from "@/components/app-tabs";
import { IconPlus } from "@/components/icons";
import { InstallStrip } from "@/components/install-prompt";
import { Avatar, Button, EmptyState, PageHeader, Screen, Spacer, TextLink } from "@/components/ui";
import { listsForUser } from "@/lib/core/lists";
import { getDb } from "@/lib/db";
import { hasEngaged } from "@/lib/install-prompt";
import { fa } from "@/lib/format";
import { requireUser } from "@/lib/session";
import { listScale } from "@/lib/type-colors";

export const metadata: Metadata = { title: "لیست‌های من" };

/** My lists (DESIGN.md): Telegram rows; the list's own colour on its initial; counts; high-priority marker. */
export default async function ListsPage() {
  const user = await requireUser();
  const lists = await listsForUser(await getDb(), user.id);

  if (lists.length === 0) {
    return (
      <Screen className="pb-0">
        <PageHeader title="لیست‌های من" />
        <Spacer />
        <EmptyState title="هنوز لیستی نداری" text="یه لیست بساز و جاهایی که می‌خوای بری رو اونجا جمع کن. بعداً می‌تونی بقیه رو هم دعوت کنی.">
          <div className="flex flex-col gap-2.5">
            <Button href="/lists/new">ساخت اولین لیست</Button>
            <Button href="/join" variant="secondary">
              لینک دعوت دارم
            </Button>
          </div>
        </EmptyState>
        <Spacer />
        <AppTabs active="lists" />
      </Screen>
    );
  }

  return (
    <Screen className="gap-0 pb-0">
      <PageHeader
        title="لیست‌های من"
        subtitle="آخر هفته کجا بریم؟"
        trailing={
          <Link href="/lists/new" className="inline-flex items-center gap-1 self-start pt-3 text-[15px] text-accent">
            <IconPlus size={18} /> لیست جدید
          </Link>
        }
      />
      <ul className="-mx-4 pt-3">
        {lists.map((list, i) => (
          <li key={list.id}>
            <Link href={`/l/${list.id}`} className="flex h-[76px] items-center gap-2.5 ps-2.5 active:bg-fill">
              <Avatar name={list.name} size={60} scale={listScale(i)} />
              <div className="flex h-full min-w-0 flex-1 flex-col justify-center border-b-[0.67px] border-line pe-2.5">
                <h3 className="truncate text-[17px] font-semibold">{list.name}</h3>
                <div className="flex items-baseline justify-between gap-3">
                  <span className="truncate text-[15px] text-sub">
                    {fa(list.placeCount - list.doneCount)} جای نرفته · {fa(list.doneCount)} جای رفته
                  </span>
                  {list.highCount > 0 ? (
                    <span className="inline-flex shrink-0 items-center gap-1.5 text-[13px] font-semibold text-accent">
                      <span className="h-2 w-2 rounded-full bg-accent" aria-hidden />
                      {fa(list.highCount)} اولویت بالا
                    </span>
                  ) : null}
                </div>
              </div>
            </Link>
          </li>
        ))}
      </ul>
      <div className="pt-4">
        <TextLink href="/join" tone="sub">
          لینک دعوت دارم
        </TextLink>
      </div>
      <AppTabs active="lists" above={<InstallStrip engaged={hasEngaged(lists)} />} />
    </Screen>
  );
}
