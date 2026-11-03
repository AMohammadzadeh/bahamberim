"use client";

import { useRouter } from "next/navigation";
import { cancelInviteAction, ensureInviteAction, renewInviteAction } from "@/app/actions/lists";
import { IconShare } from "@/components/icons";
import { useToast } from "@/components/toast";
import { useOrigin } from "@/components/use-origin";
import { useAction } from "@/components/use-action";
import { Button, ErrorText, Spacer, TextLink, cx } from "@/components/ui";
import { track } from "@/lib/analytics/browser";
import { fa } from "@/lib/format";

export function InviteView({
  listId,
  listName,
  token,
  daysLeft,
  fromList,
}: {
  listId: string;
  listName: string;
  token: string | null;
  daysLeft: number;
  /** keeps the back button's destination when this screen replaces its own URL */
  fromList: boolean;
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
      track("invite_sent");
      toast("لینک کپی شد");
    } catch {
      toast("کپی نشد؛ لینک رو دستی انتخاب کن");
    }
  }

  async function share() {
    if (navigator.share) {
      try {
        await navigator.share({ title: "باهم بریم", text: `بیا توی لیست «${listName}»`, url });
        track("invite_sent");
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
          لینک فعالی برای این لیست نیست. یه لینک بساز و برای کسی که می‌خوای بفرست؛ هر کسی با این لینک وارد بشه، عضو لیست «{listName}» می‌شه.
        </p>
        <Spacer />
        <ErrorText>{create.error}</ErrorText>
        <Button
          loading={create.pending}
          onClick={() =>
            create.run(
              () => ensureInviteAction(listId),
              () => {
                router.replace(`/l/${listId}/invite${fromList ? "?from=list" : ""}`);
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
    { label: "تلگرام", letter: "ت", tone: "bg-fill", href: `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(`بیا توی لیست «${listName}»`)}` },
    { label: "ایتا", letter: "ا", tone: "bg-fill", href: `https://eitaa.com/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(`بیا توی لیست «${listName}»`)}` },
    { label: "پیامک", letter: "پ", tone: "bg-fill", href: `sms:?&body=${encodeURIComponent(message)}` },
  ];

  return (
    <>
      <p className="text-[15px] leading-7 text-sub">
        لینک رو برای کسی که می‌خوای بفرست. هر کسی با این لینک وارد بشه، عضو لیست «{listName}» می‌شه.
      </p>

      <div className="flex flex-col gap-1.5">
        <p className="text-[13px] text-sub">لینک دعوت</p>
        <div className="flex h-12 items-center rounded-[10px] bg-fill px-3">
          <span dir="ltr" className="min-w-0 flex-1 truncate text-start text-[17px]" data-testid="invite-url">
            {url || "…"}
          </span>
        </div>
        <div className="flex items-center justify-between">
          <p className="text-[13px] text-sub">اعتبار لینک: {fa(daysLeft)} روز دیگه</p>
          <button type="button" onClick={copy} disabled={!url} className="text-[15px] text-accent disabled:text-sub">
            کپی لینک
          </button>
        </div>
      </div>

      <div className="flex justify-center gap-8">
        {shareLinks.map((s) => (
          <a key={s.label} href={s.href} onClick={() => track("invite_sent")} target={s.href.startsWith("http") ? "_blank" : undefined} rel="noopener noreferrer" className="flex flex-col items-center gap-1.5 py-2">
            <span className={cx("grid h-14 w-14 place-items-center rounded-full text-[20px] font-semibold", s.tone)}>{s.letter}</span>
            <span className="text-[13px] text-sub">{s.label}</span>
          </a>
        ))}
      </div>

      <p className="text-[13px] leading-6 text-sub">هر وقت بخوای می‌تونی لینک دعوت رو لغو کنی؛ بعد از اون دیگه کار نمی‌کنه.</p>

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
              router.replace(`/l/${listId}/invite?cancelled=1${fromList ? "&from=list" : ""}`);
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
