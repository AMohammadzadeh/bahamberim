"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { deleteListAction, removeMemberAction, renameListAction, updatePermissionAction } from "@/app/actions/lists";
import { restorePlaceAction } from "@/app/actions/places";
import { IconAlert, IconChevronLeft, IconLogout, IconPlus, IconTrash } from "@/components/icons";
import { Dialog, Sheet } from "@/components/sheet";
import { useToast } from "@/components/toast";
import { useAction } from "@/components/use-action";
import { Avatar, Button, ErrorText, cx, inputClass } from "@/components/ui";
import type { ListPermissions, PermissionKey, PermissionValue, Role } from "@/lib/db/schema";

interface Member {
  userId: string;
  name: string | null;
  role: Role;
}

// a Telegram settings row: content, then a hairline that runs to the screen edge
const ROW = "flex min-h-[52px] w-full items-center justify-between gap-3 border-b-[0.67px] border-line py-2.5 text-start";

const RULES: { key: PermissionKey; label: string; question: string }[] = [
  { key: "add", label: "افزودن جا", question: "چه کسی می‌تونه جا اضافه کنه؟" },
  { key: "edit", label: "ویرایش جاها", question: "چه کسی می‌تونه جاها رو ویرایش کنه؟" },
  { key: "visit", label: "ثبت «رفتیم»", question: "چه کسی می‌تونه «رفتیم» رو علامت بزنه؟" },
  { key: "delete", label: "حذف جا", question: "چه کسی می‌تونه جا حذف کنه؟" },
  { key: "invite", label: "ساختن لینک دعوت", question: "چه کسی می‌تونه لینک دعوت بسازه؟" },
];

const VALUE_LABEL: Record<PermissionValue, string> = { all: "همهٔ اعضا", creator: "فقط سازنده", none: "هیچ‌کس" };
const OPTIONS: { value: PermissionValue; label: string; hint: string; only?: PermissionKey }[] = [
  { value: "all", label: "همهٔ اعضا", hint: "هر عضوی می‌تونه این کار رو بکنه" },
  { value: "creator", label: "فقط سازنده", hint: "فقط کسی که لیست رو ساخته" },
  { value: "none", label: "هیچ‌کس", hint: "این کار غیرفعال می‌شه", only: "delete" },
];

export function SettingsView({
  listId,
  listName,
  isCreator,
  meId,
  permissions,
  canInvite,
  members,
  restorable,
}: {
  listId: string;
  listName: string;
  isCreator: boolean;
  meId: string;
  permissions: ListPermissions;
  canInvite: boolean;
  members: Member[];
  restorable: { id: string; name: string }[];
}) {
  const router = useRouter();
  const toast = useToast();
  const [renaming, setRenaming] = useState(false);
  const [draft, setDraft] = useState(listName);
  const [picking, setPicking] = useState<PermissionKey | null>(null);
  const [removing, setRemoving] = useState<Member | null>(null);
  const [leaving, setLeaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const rename = useAction();
  const perm = useAction();
  const member = useAction();
  const list = useAction();
  const restore = useAction();

  const rule = RULES.find((r) => r.key === picking);

  return (
    <>
      <button
        type="button"
        disabled={!isCreator}
        onClick={() => {
          setDraft(listName);
          setRenaming(true);
        }}
        className={cx(ROW, "disabled:cursor-default")}
      >
        <span className="min-w-0">
          <span className="block text-[17px]">نام لیست</span>
          <span className="block truncate text-[13px] text-sub">{listName}</span>
        </span>
        {isCreator ? <span className="text-[15px] text-accent">تغییر</span> : null}
      </button>

      <section>
        <h2 className="pt-4 pb-1 text-[13px] text-sub">اعضای لیست</h2>
        {members.map((m) => (
          <div key={m.userId} className="flex items-center gap-3">
            <Avatar name={m.name} size={40} />
            <div className={cx(ROW, "flex-1")}>
              <span className="min-w-0">
                <span className="block truncate text-[17px]">
                  {m.name ?? "بدون اسم"}
                  {m.userId === meId ? " (تو)" : ""}
                </span>
                <span className="block text-[13px] text-sub">{m.role === "creator" ? "سازندهٔ لیست" : "عضو"}</span>
              </span>
              {isCreator && m.role !== "creator" ? (
                <button type="button" onClick={() => setRemoving(m)} className="text-[15px] text-danger">
                  حذف از لیست
                </button>
              ) : null}
            </div>
          </div>
        ))}
        {canInvite ? (
          <Link href={`/l/${listId}/invite`} className={cx(ROW, "justify-start gap-3 text-accent")}>
            <IconPlus size={22} />
            <span className="text-[17px]">دعوت عضو جدید</span>
          </Link>
        ) : null}
      </section>

      <section>
        <h2 className="pt-4 pb-1 text-[13px] text-sub">چه کسی می‌تونه…</h2>
        {RULES.map((r) => (
          <button key={r.key} type="button" disabled={!isCreator} onClick={() => setPicking(r.key)} className={cx(ROW, "disabled:cursor-default")}>
            <span className="text-[17px]">{r.label}</span>
            <span className="flex items-center gap-1 text-[15px] text-sub">
              {VALUE_LABEL[permissions[r.key]]}
              {isCreator ? <IconChevronLeft size={18} /> : null}
            </span>
          </button>
        ))}
        {!isCreator ? <p className="pt-2 text-[13px] text-sub">فقط سازندهٔ لیست می‌تونه این‌ها رو عوض کنه.</p> : null}
      </section>

      <Link href={`/l/${listId}/types`} className={cx(ROW, "mt-4")}>
        <span className="text-[17px]">نوع جاها</span>
        <span className="flex items-center gap-1 text-[15px] text-sub">
          مدیریت <IconChevronLeft size={18} />
        </span>
      </Link>

      {restorable.length > 0 ? (
        <section>
          <h2 className="pt-4 pb-1 text-[13px] text-sub">جاهای حذف‌شده (تا ۳۰ روز برمی‌گردن)</h2>
          {restorable.map((p) => (
            <div key={p.id} className={ROW}>
              <span className="truncate text-[17px]">{p.name}</span>
              <button
                type="button"
                disabled={restore.pending}
                onClick={() =>
                  restore.run(
                    () => restorePlaceAction(p.id),
                    () => {
                      toast(`«${p.name}» برگشت`);
                      router.refresh();
                    },
                  )
                }
                className="text-[15px] text-accent"
              >
                برگردون
              </button>
            </div>
          ))}
          <ErrorText>{restore.error}</ErrorText>
        </section>
      ) : null}

      {isCreator ? (
        <button type="button" onClick={() => setDeleting(true)} className={cx(ROW, "mt-4 justify-start gap-3 text-danger")}>
          <IconTrash size={22} />
          <span className="text-[17px]">حذف لیست</span>
        </button>
      ) : (
        <button type="button" onClick={() => setLeaving(true)} className={cx(ROW, "mt-4 justify-start gap-3 text-danger")}>
          <IconLogout size={22} />
          <span className="text-[17px]">خروج از لیست</span>
        </button>
      )}

      <Sheet open={renaming} onClose={() => setRenaming(false)} title="نام لیست">
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            rename.run(
              () => renameListAction(listId, draft),
              () => {
                setRenaming(false);
                router.refresh();
              },
            );
          }}
        >
          <input value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={60} className={inputClass} aria-label="نام لیست" autoFocus />
          <ErrorText>{rename.error}</ErrorText>
          <Button type="submit" loading={rename.pending} disabled={!draft.trim()}>
            ذخیره
          </Button>
        </form>
      </Sheet>

      <Sheet open={picking !== null} onClose={() => setPicking(null)} title={rule?.question}>
        <div className="flex flex-col" role="radiogroup" aria-label={rule?.label}>
          {picking
            ? OPTIONS.filter((o) => !o.only || o.only === picking).map((o) => {
                const selected = permissions[picking] === o.value;
                return (
                  <button
                    key={o.value}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    disabled={perm.pending}
                    onClick={() =>
                      perm.run(
                        () => updatePermissionAction(listId, picking, o.value),
                        () => {
                          setPicking(null);
                          router.refresh();
                        },
                      )
                    }
                    className="flex items-center gap-3 border-b-[0.67px] border-line py-3 text-start"
                  >
                    <span className="grid h-[22px] w-[22px] shrink-0 place-items-center rounded-full border-2 border-ink" aria-hidden>
                      {selected ? <span className="h-2.5 w-2.5 rounded-full bg-ink" /> : null}
                    </span>
                    <span>
                      <span className="block text-[17px]">{o.label}</span>
                      <span className="block text-[13px] text-sub">{o.hint}</span>
                    </span>
                  </button>
                );
              })
            : null}
        </div>
        <ErrorText>{perm.error}</ErrorText>
      </Sheet>

      <Dialog open={removing !== null} onClose={() => setRemoving(null)} label="حذف عضو">
        <h2 className="text-[17px] font-semibold">{removing?.name ?? "این عضو"} از لیست حذف بشه؟</h2>
        <p className="text-[15px] leading-6 text-sub">دیگه به این لیست دسترسی نداره. جاهایی که اضافه کرده می‌مونن.</p>
        <ErrorText>{member.error}</ErrorText>
        <Button
          variant="danger"
          loading={member.pending}
          onClick={() =>
            removing &&
            member.run(
              () => removeMemberAction(listId, removing.userId),
              () => {
                setRemoving(null);
                router.refresh();
              },
            )
          }
        >
          <IconTrash size={20} /> حذف از لیست
        </Button>
        <Button variant="secondary" onClick={() => setRemoving(null)}>
          انصراف
        </Button>
      </Dialog>

      <Dialog open={leaving} onClose={() => setLeaving(false)} label="خروج از لیست">
        <h2 className="text-[17px] font-semibold">از «{listName}» خارج می‌شی؟</h2>
        <p className="text-[15px] leading-6 text-sub">برای برگشتن باید دوباره دعوت بشی.</p>
        <ErrorText>{member.error}</ErrorText>
        <Button
          variant="danger"
          loading={member.pending}
          onClick={() =>
            member.run(
              () => removeMemberAction(listId, meId),
              () => {
                router.replace("/lists");
                router.refresh();
              },
            )
          }
        >
          خروج
        </Button>
        <Button variant="secondary" onClick={() => setLeaving(false)}>
          انصراف
        </Button>
      </Dialog>

      <Dialog open={deleting} onClose={() => setDeleting(false)} label="حذف لیست">
        <div className="grid h-14 w-14 place-items-center rounded-full bg-danger-soft text-danger">
          <IconAlert size={28} />
        </div>
        <h2 className="text-[17px] font-semibold">لیست «{listName}» حذف بشه؟</h2>
        <p className="text-[15px] leading-6 text-sub">لیست و همهٔ جاهاش برای همهٔ اعضا حذف می‌شه و برنمی‌گرده.</p>
        <ErrorText>{list.error}</ErrorText>
        <Button
          variant="danger"
          loading={list.pending}
          onClick={() =>
            list.run(
              () => deleteListAction(listId),
              () => {
                router.replace("/lists");
                router.refresh();
              },
            )
          }
        >
          <IconTrash size={20} /> حذف لیست
        </Button>
        <Button variant="secondary" onClick={() => setDeleting(false)}>
          انصراف
        </Button>
      </Dialog>
    </>
  );
}
