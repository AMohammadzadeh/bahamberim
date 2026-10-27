"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { addTypeAction, deleteTypeAction, renameTypeAction, reorderTypesAction } from "@/app/actions/lists";
import { IconChevronLeft, IconChevronRight, TypeIcon } from "@/components/icons";
import { Dialog, Sheet } from "@/components/sheet";
import { useAction } from "@/components/use-action";
import { Button, Card, Divider, ErrorText, cx, inputClass } from "@/components/ui";
import { fa } from "@/lib/format";

interface TypeRow {
  id: string;
  name: string;
  icon: string;
  count: number;
}

const ICONS = [
  { key: "fork", label: "غذا" },
  { key: "cup", label: "نوشیدنی" },
  { key: "camera", label: "دیدنی" },
  { key: "tree", label: "طبیعت" },
  { key: "pin", label: "عمومی" },
] as const;

export function TypesView({ listId, canEdit, types }: { listId: string; canEdit: boolean; types: TypeRow[] }) {
  const router = useRouter();
  const [renaming, setRenaming] = useState<TypeRow | null>(null);
  const [draft, setDraft] = useState("");
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState("");
  const [newIcon, setNewIcon] = useState<(typeof ICONS)[number]["key"]>("pin");
  const [deleting, setDeleting] = useState<TypeRow | null>(null);
  const rename = useAction();
  const add = useAction();
  const del = useAction();
  const reorder = useAction();

  function move(index: number, delta: -1 | 1) {
    const ids = types.map((t) => t.id);
    const target = index + delta;
    if (target < 0 || target >= ids.length) return;
    [ids[index], ids[target]] = [ids[target], ids[index]];
    reorder.run(
      () => reorderTypesAction(listId, ids),
      () => router.refresh(),
    );
  }

  return (
    <>
      {types.length > 0 ? (
        <Card>
          {types.map((t, i) => (
            <div key={t.id}>
              {i > 0 ? <Divider /> : null}
              <div className="flex items-center gap-3 px-4 py-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-butter text-accent">
                  <TypeIcon icon={t.icon} size={20} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-base font-medium">{t.name}</p>
                  <p className="text-xs text-sub">{fa(t.count)} جا</p>
                </div>
                {canEdit ? (
                  <div className="flex items-center gap-1">
                    <button type="button" aria-label="بالاتر" disabled={i === 0 || reorder.pending} onClick={() => move(i, -1)} className="rotate-90 p-1 text-sub disabled:opacity-30">
                      <IconChevronLeft size={18} />
                    </button>
                    <button type="button" aria-label="پایین‌تر" disabled={i === types.length - 1 || reorder.pending} onClick={() => move(i, 1)} className="rotate-90 p-1 text-sub disabled:opacity-30">
                      <IconChevronRight size={18} />
                    </button>
                    <button type="button" onClick={() => { setDraft(t.name); setRenaming(t); }} className="px-2 text-[13px] font-medium text-accent">
                      ویرایش
                    </button>
                    <button type="button" onClick={() => setDeleting(t)} className="px-1 text-[13px] font-medium text-danger">
                      حذف
                    </button>
                  </div>
                ) : null}
              </div>
            </div>
          ))}
        </Card>
      ) : (
        <p className="py-4 text-center text-sm text-sub">هنوز نوعی نداری. یکی اضافه کن.</p>
      )}
      <ErrorText>{reorder.error}</ErrorText>

      {canEdit ? (
        <button
          type="button"
          onClick={() => setAdding(true)}
          className="rounded-[20px] border-2 border-dashed border-accent px-4 py-3.5 text-[15px] font-medium text-accent"
        >
          + نوع جدید
        </button>
      ) : null}
      <p className="px-1 text-xs leading-5 text-sub">اگه نوعی رو حذف کنی، جاهای اون «بدون نوع» می‌شن و پاک نمی‌شن.</p>

      <Sheet open={adding} onClose={() => setAdding(false)} title="نوع جدید">
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            add.run(
              () => addTypeAction(listId, newName, newIcon),
              () => {
                setAdding(false);
                setNewName("");
                router.refresh();
              },
            );
          }}
        >
          <input value={newName} onChange={(e) => setNewName(e.target.value)} maxLength={30} placeholder="مثلاً پارک" aria-label="اسم نوع" className={inputClass} autoFocus />
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="شکل نوع">
            {ICONS.map((ic) => (
              <button
                key={ic.key}
                type="button"
                role="radio"
                aria-checked={newIcon === ic.key}
                onClick={() => setNewIcon(ic.key)}
                className={cx("flex items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-medium", newIcon === ic.key ? "bg-accent text-white" : "bg-chip text-chip-ink")}
              >
                <TypeIcon icon={ic.key} size={16} /> {ic.label}
              </button>
            ))}
          </div>
          <ErrorText>{add.error}</ErrorText>
          <Button type="submit" loading={add.pending} disabled={!newName.trim()}>
            افزودن
          </Button>
        </form>
      </Sheet>

      <Sheet open={renaming !== null} onClose={() => setRenaming(null)} title="ویرایش نوع">
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!renaming) return;
            rename.run(
              () => renameTypeAction(listId, renaming.id, draft),
              () => {
                setRenaming(null);
                router.refresh();
              },
            );
          }}
        >
          <input value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={30} aria-label="اسم نوع" className={inputClass} autoFocus />
          <ErrorText>{rename.error}</ErrorText>
          <Button type="submit" loading={rename.pending} disabled={!draft.trim()}>
            ذخیره
          </Button>
        </form>
      </Sheet>

      <Dialog open={deleting !== null} onClose={() => setDeleting(null)} label="حذف نوع">
        <h2 className="text-[19px] font-bold">نوع «{deleting?.name}» حذف بشه؟</h2>
        <p className="text-sm leading-6 text-sub">
          {deleting && deleting.count > 0 ? `${fa(deleting.count)} جای این نوع می‌مونن و «بدون نوع» می‌شن.` : "جایی با این نوع نیست."}
        </p>
        <ErrorText>{del.error}</ErrorText>
        <Button
          variant="danger"
          loading={del.pending}
          onClick={() =>
            deleting &&
            del.run(
              () => deleteTypeAction(listId, deleting.id),
              () => {
                setDeleting(null);
                router.refresh();
              },
            )
          }
        >
          حذف نوع
        </Button>
        <Button variant="secondary" onClick={() => setDeleting(null)}>
          بیخیال
        </Button>
      </Dialog>
    </>
  );
}
