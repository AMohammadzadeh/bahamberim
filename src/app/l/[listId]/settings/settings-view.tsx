"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { deleteListAction, removeMemberAction, renameListAction, updatePermissionAction } from "@/app/actions/lists";
import { restorePlaceAction } from "@/app/actions/places";
import { IconAlert, IconChevronLeft, IconPlus } from "@/components/icons";
import { Dialog, Sheet } from "@/components/sheet";
import { useToast } from "@/components/toast";
import { useAction } from "@/components/use-action";
import { Avatar, Button, Card, Divider, ErrorText, SectionTitle, TextLink, cx, inputClass } from "@/components/ui";
import type { ListPermissions, PermissionKey, PermissionValue, Role } from "@/lib/db/schema";

interface Member {
  userId: string;
  name: string | null;
  role: Role;
}

const RULES: { key: PermissionKey; label: string; question: string }[] = [
  { key: "add", label: "افزودن جا", question: "چه کسی می‌تونه جا اضافه کنه؟" },
  { key: "edit", label: "ویرایش جاها", question: "چه کسی می‌تونه جاها رو ویرایش کنه؟" },
  { key: "visit", label: "علامت‌زدن «رفتیم»", question: "چه کسی می‌تونه «رفتیم» رو علامت بزنه؟" },
  { key: "delete", label: "حذف جا", question: "چه کسی می‌تونه جا حذف کنه؟" },
  { key: "invite", label: "دعوت عضو جدید", question: "چه کسی می‌تونه عضو جدید دعوت کنه؟" },
];

const VALUE_LABEL: Record<PermissionValue, string> = { all: "همه اعضا", creator: "فقط سازنده", none: "هیچ‌کس" };
const OPTIONS: { value: PermissionValue; label: string; hint: string; only?: PermissionKey }[] = [
  { value: "all", label: "همه اعضا", hint: "هر عضوی می‌تونه این کار رو بکنه" },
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
      <Card className="flex items-center gap-3 px-[18px] py-3.5">
        <div className="min-w-0 flex-1">
          <p className="text-xs text-sub">نام لیست</p>
          <p className="truncate text-lg font-bold">{listName}</p>
        </div>
        {isCreator ? (
          <button type="button" onClick={() => { setDraft(listName); setRenaming(true); }} className="text-sm font-medium text-accent">
            تغییر
          </button>
        ) : null}
      </Card>

      <section className="flex flex-col gap-2">
        <SectionTitle>اعضا</SectionTitle>
        <Card>
          {members.map((m, i) => (
            <div key={m.userId}>
              {i > 0 ? <Divider /> : null}
              <div className="flex items-center gap-3 px-4 py-3">
                <Avatar name={m.name} tone={m.role === "creator" ? "peach" : "butter"} size={40} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[15px] font-medium">
                    {m.name ?? "بدون اسم"}
                    {m.userId === meId ? " (تو)" : ""}
                  </p>
                  <p className="text-xs text-sub">{m.role === "creator" ? "سازنده‌ی لیست" : "عضو"}</p>
                </div>
                {isCreator && m.role !== "creator" ? (
                  <button type="button" onClick={() => setRemoving(m)} className="text-xs font-medium text-danger">
                    حذف
                  </button>
                ) : (
                  <span className={cx("rounded-full px-3 py-1 text-xs font-medium", m.role === "creator" ? "bg-butter text-chip-ink" : "bg-chip text-chip-ink")}>
                    {m.role === "creator" ? "سازنده" : "عضو"}
                  </span>
                )}
              </div>
            </div>
          ))}
          {canInvite ? (
            <>
              <Divider />
              <Link href={`/l/${listId}/invite`} className="flex items-center gap-3 px-4 py-3">
                <span className="grid h-10 w-10 place-items-center rounded-full bg-chip text-accent">
                  <IconPlus size={20} />
                </span>
                <span className="text-[15px] font-medium text-accent">دعوت عضو جدید</span>
              </Link>
            </>
          ) : null}
        </Card>
      </section>

      <section className="flex flex-col gap-2">
        <SectionTitle>چه کسی می‌تونه...</SectionTitle>
        <Card>
          {RULES.map((r, i) => (
            <div key={r.key}>
              {i > 0 ? <Divider /> : null}
              <button
                type="button"
                disabled={!isCreator}
                onClick={() => setPicking(r.key)}
                className="flex w-full items-center justify-between gap-3 px-4 py-3 text-start disabled:cursor-default"
              >
                <span className="text-[15px] font-medium">{r.label}</span>
                <span
                  className={cx(
                    "rounded-full px-3 py-1.5 text-[13px] font-medium text-chip-ink",
                    permissions[r.key] === "all" ? "bg-chip" : "border border-line bg-white",
                  )}
                >
                  {VALUE_LABEL[permissions[r.key]]}
                </span>
              </button>
            </div>
          ))}
        </Card>
        {!isCreator ? <p className="px-1 text-xs text-sub">فقط سازنده‌ی لیست می‌تونه این‌ها رو عوض کنه.</p> : null}
      </section>

      <Card>
        <Link href={`/l/${listId}/types`} className="flex items-center justify-between gap-3 px-4 py-3.5">
          <span className="text-[15px] font-medium">نوع جاها</span>
          <span className="flex items-center gap-1 text-sm text-sub">
            مدیریت <IconChevronLeft size={16} />
          </span>
        </Link>
      </Card>

      {restorable.length > 0 ? (
        <section className="flex flex-col gap-2">
          <SectionTitle>جاهای حذف‌شده (تا ۳۰ روز قابل برگردوندن)</SectionTitle>
          <Card>
            {restorable.map((p, i) => (
              <div key={p.id}>
                {i > 0 ? <Divider /> : null}
                <div className="flex items-center justify-between gap-3 px-4 py-3">
                  <span className="truncate text-[15px]">{p.name}</span>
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
                    className="text-sm font-medium text-accent"
                  >
                    برگردون
                  </button>
                </div>
              </div>
            ))}
          </Card>
          <ErrorText>{restore.error}</ErrorText>
        </section>
      ) : null}

      <div className="pt-2">
        {isCreator ? (
          <TextLink tone="danger" onClick={() => setDeleting(true)}>
            حذف لیست
          </TextLink>
        ) : (
          <TextLink tone="danger" onClick={() => setLeaving(true)}>
            خروج از لیست
          </TextLink>
        )}
      </div>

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
        <div className="flex flex-col gap-2.5" role="radiogroup" aria-label={rule?.label}>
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
                    className={cx(
                      "flex items-center gap-3 rounded-[20px] border px-4 py-3.5 text-start",
                      selected ? "border-accent bg-chip" : "border-line bg-white",
                    )}
                  >
                    <span className={cx("h-[22px] w-[22px] shrink-0 rounded-full border-2", selected ? "border-[7px] border-accent bg-white" : "border-line")} aria-hidden />
                    <span>
                      <span className="block text-base font-medium">{o.label}</span>
                      <span className="block text-xs text-sub">{o.hint}</span>
                    </span>
                  </button>
                );
              })
            : null}
        </div>
        <ErrorText>{perm.error}</ErrorText>
      </Sheet>

      <Dialog open={removing !== null} onClose={() => setRemoving(null)} label="حذف عضو">
        <h2 className="text-[19px] font-bold">{removing?.name ?? "این عضو"} از لیست حذف بشه؟</h2>
        <p className="text-sm leading-6 text-sub">دیگه به این لیست دسترسی نداره. جاهایی که اضافه کرده می‌مونن.</p>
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
          حذف
        </Button>
        <Button variant="secondary" onClick={() => setRemoving(null)}>
          بیخیال
        </Button>
      </Dialog>

      <Dialog open={leaving} onClose={() => setLeaving(false)} label="خروج از لیست">
        <h2 className="text-[19px] font-bold">از «{listName}» خارج می‌شی؟</h2>
        <p className="text-sm leading-6 text-sub">برای برگشتن باید دوباره دعوت بشی.</p>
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
          بیخیال
        </Button>
      </Dialog>

      <Dialog open={deleting} onClose={() => setDeleting(false)} label="حذف لیست">
        <div className="grid h-14 w-14 place-items-center rounded-full bg-danger-soft text-danger">
          <IconAlert size={28} />
        </div>
        <h2 className="text-[19px] font-bold">لیست «{listName}» حذف بشه؟</h2>
        <p className="text-sm leading-6 text-sub">لیست و همه‌ی جاهاش برای همه‌ی اعضا از بین می‌ره.</p>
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
          حذف لیست
        </Button>
        <Button variant="secondary" onClick={() => setDeleting(false)}>
          بیخیال
        </Button>
      </Dialog>
    </>
  );
}
