import type { Metadata } from "next";
import { TrackOnShow } from "@/components/analytics";
import { cache } from "react";
import { Avatar, Button, Screen, Spacer, TextLink } from "@/components/ui";
import { IconAlert } from "@/components/icons";
import { getInvitePreview } from "@/lib/core/invites";
import type { ListPermissions } from "@/lib/db/schema";
import { getDb } from "@/lib/db";
import { fa } from "@/lib/format";
import { getCurrentUser } from "@/lib/session";
import { inviteMetadata } from "@/lib/share-metadata";
import { withProductEvents } from "@/lib/product-event-request";
import { JoinButton } from "./join-button";

const loadPreview = cache(async (token: string) => withProductEvents(async () => {
  const user = await getCurrentUser();
  return getInvitePreview(await getDb(), token, { viewerId: user?.id });
}));

export async function generateMetadata({ params }: PageProps<"/join/[token]">): Promise<Metadata> {
  return inviteMetadata(await loadPreview((await params).token));
}

const ABILITIES: [keyof ListPermissions, string][] = [
  ["add", "جا اضافه کنی"],
  ["edit", "جاها رو ویرایش کنی"],
  ["visit", "«رفتیم» رو ثبت کنی"],
  ["delete", "جا حذف کنی"],
  ["invite", "لینک دعوت بسازی"],
];

const BAD_LINK: Record<string, string> = {
  expired: "از کسی که دعوتت کرده لینک جدید بگیر.",
  cancelled: "این لینک لغو شده. از کسی که دعوتت کرده لینک جدید بگیر.",
  not_found: "این لینک درست نیست.",
};

export default async function JoinPage({ params, searchParams }: PageProps<"/join/[token]">) {
  const { token } = await params;
  const auto = (await searchParams).auto === "1";
  const preview = await loadPreview(token);
  const user = await getCurrentUser();

  if (preview.status !== "valid") {
    return (
      <Screen center>
        <div className="flex flex-col items-center gap-3 text-center">
          <IconAlert size={32} className="text-sub" />
          <h1 className="text-[22px] font-semibold">این لینک دعوت دیگه معتبر نیست</h1>
          <p className="text-[15px] leading-7 text-sub">{BAD_LINK[preview.status]}</p>
        </div>
        <Spacer />
        <Button href={user ? "/lists" : "/"}>برو به با هم بریم</Button>
      </Screen>
    );
  }

  const inviter = preview.inviterName ?? "یکی از اعضا";
  const abilities = ABILITIES.filter(([key]) => preview.permissions?.[key] === "all").map(([, label]) => label);
  const nextPath = `/join/${token}?auto=1`;

  return (
    <Screen roomy>
      {/* coming back from sign-in with auto=1 is the same person, already counted */}
      {auto ? null : <TrackOnShow event="invite_opened" />}
      <div className="flex flex-col items-center gap-2 text-center">
        <Avatar name={preview.inviterName ?? null} size={60} />
        <h1 className="pt-2 text-[28px] font-semibold leading-snug">{inviter} تو رو دعوت کرده</h1>
        <p className="text-[15px] leading-7 text-sub">
          به لیست «{preview.listName}» بپیوند تا جاهایی که می‌خواید برید رو با هم جمع کنید.
        </p>
      </div>

      <section className="flex flex-col gap-1">
        <h2 className="text-[13px] text-sub">پیش‌نمایش لیست</h2>
        {preview.samplePlaces && preview.samplePlaces.length > 0 ? (
          <ul>
            {preview.samplePlaces.map((name, i) => (
              <li key={name + i} className="flex items-center gap-3">
                <Avatar name={name} size={40} />
                <span className="flex-1 border-b-[0.67px] border-line py-3 text-[17px]">{name}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-[15px] text-sub">هنوز جایی توی لیست نیست.</p>
        )}
        <p className="pt-1 text-[13px] text-sub">
          {fa(preview.placeCount ?? 0)} جا · {fa(preview.doneCount ?? 0)} جای رفته
        </p>
      </section>

      {abilities.length > 0 ? (
        <p className="text-[13px] leading-6 text-sub">با پیوستن می‌تونی {abilities.join("، ")}.</p>
      ) : null}

      <Spacer />
      {user ? (
        <JoinButton token={token} auto={auto} />
      ) : (
        <>
          <Button href={`/signin?next=${encodeURIComponent(nextPath)}`}>ورود و پیوستن</Button>
          <TextLink tone="sub">با ایمیلت وارد می‌شی</TextLink>
        </>
      )}
    </Screen>
  );
}
