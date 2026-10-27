import type { Metadata } from "next";
import { Avatar, Button, Card, Screen, Spacer, TextLink } from "@/components/ui";
import { IconAlert } from "@/components/icons";
import { getInvitePreview } from "@/lib/core/invites";
import type { ListPermissions } from "@/lib/db/schema";
import { getDb } from "@/lib/db";
import { fa } from "@/lib/format";
import { getCurrentUser } from "@/lib/session";
import { JoinButton } from "./join-button";

export const metadata: Metadata = { title: "دعوت به لیست" };

const ABILITIES: [keyof ListPermissions, string][] = [
  ["add", "جا اضافه کنی"],
  ["edit", "جاها رو ویرایش کنی"],
  ["visit", "«رفتیم» رو علامت بزنی"],
  ["delete", "جا حذف کنی"],
  ["invite", "دوستان بیشتری دعوت کنی"],
];

const BAD_LINK: Record<string, string> = {
  expired: "این لینک منقضی شده. از دوستت بخواه لینک جدید بفرسته.",
  cancelled: "این لینک لغو شده. از دوستت بخواه لینک جدید بفرسته.",
  not_found: "این لینک درست نیست.",
};

export default async function JoinPage({ params, searchParams }: PageProps<"/join/[token]">) {
  const { token } = await params;
  const auto = (await searchParams).auto === "1";
  const preview = await getInvitePreview(await getDb(), token);
  const user = await getCurrentUser();

  if (preview.status !== "valid") {
    return (
      <Screen center>
        <div className="flex flex-col items-center gap-3 text-center">
          <div className="grid h-24 w-24 place-items-center rounded-[36px] bg-danger-soft text-danger">
            <IconAlert size={44} />
          </div>
          <h1 className="text-[22px] font-bold">لینک کار نمی‌کنه</h1>
          <p className="text-[15px] leading-7 text-sub">{BAD_LINK[preview.status]}</p>
        </div>
        <Spacer />
        <Button href={user ? "/lists" : "/"}>برو به باهم بریم</Button>
      </Screen>
    );
  }

  const inviter = preview.inviterName ?? "یکی از دوستات";
  const abilities = ABILITIES.filter(([key]) => preview.permissions?.[key] === "all").map(([, label]) => label);
  const nextPath = `/join/${token}?auto=1`;

  return (
    <Screen roomy>
      <div className="flex flex-col items-center gap-2 text-center">
        <Avatar name={preview.inviterName ?? null} tone="butter" size={80} />
        <h1 className="pt-2 text-2xl font-bold">{inviter} تو رو دعوت کرده</h1>
        <p className="text-[15px] leading-7 text-sub">
          به لیست «{preview.listName}» بپیوندی و جاهایی که می‌خواید برید رو با هم جمع کنید
        </p>
      </div>

      <Card className="flex flex-col gap-2.5 px-4 py-3.5">
        <h2 className="text-[13px] font-medium text-sub">پیش‌نمایش لیست</h2>
        {preview.samplePlaces && preview.samplePlaces.length > 0 ? (
          <ul className="flex flex-col gap-2.5">
            {preview.samplePlaces.map((name, i) => (
              <li key={name + i} className="flex items-center gap-2.5">
                <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl text-[15px] font-bold text-accent ${i % 2 ? "bg-peach" : "bg-butter"}`}>
                  {name.charAt(0)}
                </span>
                <span className="text-[15px] font-medium">{name}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-sub">هنوز جایی توی لیست نیست.</p>
        )}
        <p className="text-xs text-sub">
          {fa(preview.placeCount ?? 0)} جا · {fa(preview.doneCount ?? 0)} جا رفته
        </p>
      </Card>

      {abilities.length > 0 ? (
        <div className="rounded-[20px] bg-peach px-4 py-3.5 text-chip-ink">
          <p className="text-[13px] font-medium">با پیوستن، می‌تونی:</p>
          <p className="text-[13px] leading-6">{abilities.join(" · ")}</p>
        </div>
      ) : null}

      <Spacer />
      {user ? (
        <JoinButton token={token} auto={auto} />
      ) : (
        <>
          <Button href={`/signin?next=${encodeURIComponent(nextPath)}`}>ورود و پیوستن</Button>
          <TextLink>با ایمیلت وارد می‌شی</TextLink>
        </>
      )}
    </Screen>
  );
}
