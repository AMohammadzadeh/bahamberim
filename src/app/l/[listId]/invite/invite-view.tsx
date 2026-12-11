"use client";

import { useEffect, useRef } from "react";
import { sendInteraction } from "@/lib/add-attempt";
import type { Interaction } from "@/lib/product-event";
import { useRouter } from "next/navigation";
import { cancelInviteAction, ensureInviteAction, renewInviteAction } from "@/app/actions/lists";
import { IconShare } from "@/components/icons";
import { useToast } from "@/components/toast";
import { QrCode } from "@/components/qr-code";
import { useOrigin } from "@/components/use-origin";
import { useAction } from "@/components/use-action";
import { Button, ErrorText, Spacer, TextLink } from "@/components/ui";
import { fa } from "@/lib/format";

export function InviteView({
  tracking,
  listId,
  listName,
  token,
  daysLeft,
  fromList,
}: {
  tracking: { userId: string; inviteId?: string; source: Extract<Interaction, { type: "invite_page_opened" }>["source"] } | null;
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

  const opened = useRef(false);
  const shown = useRef<string | null>(null);
  const qr = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!tracking) return;
    const { userId, source, inviteId } = tracking;
    let inView = false;
    function visible() {
      if (document.visibilityState !== "visible") return;
      if (!opened.current) {
        opened.current = true;
        sendInteraction({ type: "invite_page_opened", userId, listId, source });
      }
      if (!inView || !inviteId || shown.current === inviteId) return;
      shown.current = inviteId;
      sendInteraction({ type: "invite_shared", userId, listId, inviteId, method: "qr_shown" });
    }
    visible();
    document.addEventListener("visibilitychange", visible);
    const observer = "IntersectionObserver" in window ? new IntersectionObserver(([entry]) => {
      inView = entry.intersectionRatio > 0;
      visible();
    }, { threshold: [0, 0.001] }) : null;
    const code = qr.current?.querySelector("svg");
    if (code) observer?.observe(code);
    return () => {
      document.removeEventListener("visibilitychange", visible);
      observer?.disconnect();
    };
  }, [tracking, listId, origin]);

  function shared(method: "copy" | "share_sheet") {
    if (tracking?.inviteId) sendInteraction({ type: "invite_shared", userId: tracking.userId, listId, inviteId: tracking.inviteId, method });
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      shared("copy");
      toast("لینک کپی شد");
    } catch {
      toast("کپی نشد؛ لینک رو دستی انتخاب کن");
    }
  }

  async function share() {
    if (navigator.share) {
      try {
        await navigator.share({ title: "با هم بریم", text: `بیا توی لیست «${listName}»`, url });
        shared("share_sheet");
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

  return (
    <>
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

      {/* drawn only once the page knows its own address: a code of the relative path would not open anything */}
      {origin && (
        <div ref={qr} className="flex justify-center pt-2">
          <QrCode value={url} label="کد QR لینک دعوت" />
        </div>
      )}

      <p className="text-[13px] leading-6 text-sub">هر وقت بخوای می‌تونی لینک دعوت رو لغو کنی.</p>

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
