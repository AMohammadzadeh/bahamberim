import type { Metadata } from "next";
import Link from "next/link";
import { Avatar, Button, Card, EmptyState, PageHeader, Screen, Spacer } from "@/components/ui";
import { IconChevronLeft, IconPlus } from "@/components/icons";
import { listsForUser } from "@/lib/core/lists";
import { getDb } from "@/lib/db";
import { fa } from "@/lib/format";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "لیست‌های من" };

export default async function ListsPage() {
  const user = await requireUser();
  const lists = await listsForUser(await getDb(), user.id);

  const header = (
    <PageHeader
      title="لیست‌های من"
      trailing={
        <Link href="/profile" aria-label="حساب من" className="rounded-full">
          <Avatar name={user.name} tone="ink" size={44} />
        </Link>
      }
    />
  );

  if (lists.length === 0) {
    return (
      <Screen>
        {header}
        <Spacer />
        <EmptyState
          icon={<IconPlus size={56} strokeWidth={2.4} />}
          title="هنوز لیستی نداری"
          text="یه لیست بساز و همراهت رو دعوت کن تا با هم جاهای دلخواهتون رو جمع کنید"
        />
        <Spacer />
        <Button href="/lists/new">ساخت اولین لیست</Button>
        <Button href="/join" variant="secondary">
          لینک دعوت دارم
        </Button>
      </Screen>
    );
  }

  return (
    <Screen>
      {header}
      <ul className="flex flex-col gap-3 pt-2">
        {lists.map((list, i) => (
          <li key={list.id}>
            <Link href={`/l/${list.id}`}>
              <Card className="flex items-center gap-3.5 p-4 transition-transform active:scale-[0.99]">
                <span
                  className={`grid h-14 w-14 shrink-0 place-items-center rounded-[18px] text-xl font-bold text-accent ${i % 2 ? "bg-peach" : "bg-butter"}`}
                  aria-hidden
                >
                  {list.name.charAt(0)}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-lg font-bold">{list.name}</span>
                  <span className="block text-sm text-sub">
                    {fa(list.placeCount - list.doneCount)} جا مونده · {fa(list.doneCount)} جا رفته · {fa(list.memberCount)} نفر
                  </span>
                </span>
                <IconChevronLeft className="text-sub" />
              </Card>
            </Link>
          </li>
        ))}
      </ul>
      <Spacer />
      <Button href="/lists/new">
        <IconPlus size={20} /> لیست جدید
      </Button>
      <Button href="/join" variant="secondary">
        لینک دعوت دارم
      </Button>
    </Screen>
  );
}
