"use client";

import { useRouter } from "next/navigation";
import { cancelInviteAction, ensureInviteAction, renewInviteAction } from "@/app/actions/lists";
import { IconShare } from "@/components/icons";
import { useToast } from "@/components/toast";
import { useOrigin } from "@/components/use-origin";
import { useAction } from "@/components/use-action";
import { Button, Card, ErrorText, Spacer, TextLink, cx } from "@/components/ui";
import { fa } from "@/lib/format";

export function InviteView({
  listId,
  listName,
  token,
  daysLeft,
}: {
  listId: string;
  listName: string;
  token: string | null;
  daysLeft: number;
}) {
  const router = useRouter();
  const toast = useToast();
  const origin = useOrigin();
  const create = useAction();
  const renew = useAction();
  const cancel = useAction();

  const url = token ? `${origin}/join/${token}` : "";
  const message = `بیا توی لیست «${listName}» توی باهم بریم: ${url}`;

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      toast("لینک کپی شد");
    } catch {
      toast("کپی نشد؛ لینک رو دستی انتخاب کن");
    }
  }

  async function share() {
    if (navigator.share) {
      try {
        await navigator.share({ title: "باهم بریم", text: `بیا توی لیست «${listName}»`, url });
        return;
      } catch (e) {
        if ((e as Error).name === "AbortError") return;
      }
    }
    await copy();
  }

  if (!token) {
    return (
      <>
        <p className="text-[15px] leading-7 text-sub">
          لینک فعالی برای این لیست نیست. یه لینک بساز و برای دوستت بفرست؛ هر کسی با این لینک ثبت‌نام کنه، عضو لیست «{listName}» می‌شه.
        </p>
        <Spacer />
        <ErrorText>{create.error}</ErrorText>
        <Button
          loading={create.pending}
          onClick={() =>
            create.run(
              () => ensureInviteAction(listId),
              () => {
                router.replace(`/l/${listId}/invite`);
                router.refresh();
              },
            )
          }
        >
          ساخت لینک دعوت
        </Button>
      </>
    );
  }

  const shareLinks = [
    { label: "تلگرام", letter: "ت", tone: "bg-peach", href: `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(`بیا توی لیست «${listName}»`)}` },
    { label: "ایتا", letter: "ا", tone: "bg-butter", href: `https://eitaa.com/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(`بیا توی لیست «${listName}»`)}` },
    { label: "پیامک", letter: "پ", tone: "bg-chip", href: `sms:?&body=${encodeURIComponent(message)}` },
  ];

  return (
    <>
      <p className="text-[15px] leading-7 text-sub">
        لینک رو برای دوستت بفرست. هر کسی با این لینک ثبت‌نام کنه، عضو لیست «{listName}» می‌شه.
      </p>

      <Card className="flex flex-col gap-3 p-[18px]">
        <p className="text-[13px] font-medium text-sub">لینک دعوت</p>
        <div className="flex items-center gap-2.5 rounded-2xl bg-chip py-2 pe-2 ps-3.5">
          <span dir="ltr" className="min-w-0 flex-1 truncate text-start text-[15px] font-medium" data-testid="invite-url">
            {url || "…"}
          </span>
          <button type="button" onClick={copy} disabled={!url} className="shrink-0 rounded-full bg-accent px-4 py-2 text-[13px] font-medium text-white disabled:opacity-60">
            کپی
          </button>
        </div>
        <p className="text-[13px] text-sub">اعتبار لینک: {fa(daysLeft)} روز دیگه</p>
      </Card>

      <div className="flex gap-2.5">
        {shareLinks.map((s) => (
          <a key={s.label} href={s.href} target={s.href.startsWith("http") ? "_blank" : undefined} rel="noopener noreferrer" className="flex flex-1 flex-col items-center gap-1.5 rounded-[20px] bg-white py-3.5 shadow-card active:scale-[0.98]">
            <span className={cx("grid h-10 w-10 place-items-center rounded-full text-[17px] font-bold", s.tone)}>{s.letter}</span>
            <span className="text-[13px] font-medium">{s.label}</span>
          </a>
        ))}
      </div>

      <div className="rounded-[20px] bg-peach px-4 py-3.5 text-[13px] leading-6 text-chip-ink">
        می‌تونی هر وقت لینک رو لغو کنی؛ لینک قبلی دیگه کار نمی‌کنه.
      </div>

      <Spacer />
      <ErrorText>{renew.error ?? cancel.error}</ErrorText>
      <Button type="button" onClick={share}>
        <IconShare size={20} /> اشتراک‌گذاری لینک
      </Button>
      <TextLink
        onClick={() =>
          renew.run(
            () => renewInviteAction(listId),
            () => {
              toast("لینک جدید ساخته شد؛ لینک قبلی لغو شد");
              router.refresh();
            },
          )
        }
      >
        ساخت لینک جدید
      </TextLink>
      <TextLink
        tone="danger"
        onClick={() =>
          cancel.run(
            () => cancelInviteAction(listId),
            () => {
              toast("لینک لغو شد");
              router.replace(`/l/${listId}/invite?cancelled=1`);
              router.refresh();
            },
          )
        }
      >
        لغو لینک
      </TextLink>
    </>
  );
}
