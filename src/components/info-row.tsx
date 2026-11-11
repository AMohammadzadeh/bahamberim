import type { ReactNode } from "react";
import { IconChevronLeft, IconPin } from "./icons";
import { TextLink } from "./ui";

/** A detail row: grey icon on the right, content, hairline from the text edge (Telegram settings row). */
export function InfoRow({ icon, children, href }: { icon: ReactNode; children: ReactNode; href?: string }) {
  const body = (
    <>
      <span className="grid w-6 shrink-0 place-items-center text-sub">{icon}</span>
      <div className="flex min-w-0 flex-1 items-center gap-2 border-b-[0.67px] border-line py-3">
        <div className="min-w-0 flex-1">{children}</div>
        {href ? <IconChevronLeft size={18} className="shrink-0 text-sub" /> : null}
      </div>
    </>
  );
  return href ? (
    <a href={href} target="_blank" rel="noopener noreferrer nofollow" className="flex items-center gap-4 active:bg-fill">
      {body}
    </a>
  ) : (
    <div className="flex items-center gap-4">{body}</div>
  );
}

/** A place with no spot on the map, for someone who may edit it: the way to the pin screen. */
export function NoSpotRow({ href, onNavigate }: { href: string; onNavigate?: () => void }) {
  return (
    <InfoRow icon={<IconPin size={20} />}>
      <p className="text-[15px] text-sub">موقعیت روی نقشه ثبت نشده</p>
      <TextLink href={href} onNavigate={onNavigate} className="mx-0 px-0 text-start">
        افزودن موقعیت
      </TextLink>
    </InfoRow>
  );
}
