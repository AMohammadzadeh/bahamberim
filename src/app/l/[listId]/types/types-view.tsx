"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { addTypeAction, deleteTypeAction, renameTypeAction, reorderTypesAction } from "@/app/actions/lists";
import { IconChevronLeft, IconChevronRight, IconPlus, IconTrash, TypeIcon } from "@/components/icons";
import { Dialog, Sheet } from "@/components/sheet";
import { useAction } from "@/components/use-action";
import { Button, ErrorText, cx, inputClass } from "@/components/ui";
import { fa } from "@/lib/format";
import { tintStyle, typeScale } from "@/lib/type-colors";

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
        <div>
          {types.map((t, i) => {
            const content = (
              <>
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full" style={tintStyle(typeScale(types, t.id))}>
                  <TypeIcon icon={t.icon} size={20} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[17px]">{t.name}</span>
                  <span className="block text-[13px] text-sub">{fa(t.count)} جا</span>
                </span>
              </>
            );
            return (
              <div key={t.id} className="flex h-[76px] items-center gap-1 border-b-[0.67px] border-line">
                {canEdit ? (
                  <>
                    <button
                      type="button"
                      aria-label={`ویرایش نوع «${t.name}»`}
                      onClick={() => { setDraft(t.name); setRenaming(t); }}
                      className="flex h-full min-w-0 flex-1 items-center gap-3 text-start"
                    >
                      {content}
                      <IconChevronLeft size={18} className="shrink-0 text-sub" />
                    </button>
                    <div className="flex shrink-0 items-center">
                      <button type="button" aria-label="بالاتر" disabled={i === 0 || reorder.pending} onClick={() => move(i, -1)} className="grid size-11 shrink-0 rotate-90 place-items-center text-sub">
                        <IconChevronLeft size={18} className={i === 0 ? "invisible" : undefined} />
                      </button>
                      <button type="button" aria-label="پایین‌تر" disabled={i === types.length - 1 || reorder.pending} onClick={() => move(i, 1)} className="grid size-11 shrink-0 rotate-90 place-items-center text-sub">
                        <IconChevronRight size={18} className={i === types.length - 1 ? "invisible" : undefined} />
                      </button>
                    </div>
                  </>
                ) : (
                  <div className="flex min-w-0 flex-1 items-center gap-3">{content}</div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <p className="py-4 text-center text-[15px] text-sub">هنوز نوعی نداری. یکی اضافه کن.</p>
      )}
      <ErrorText>{reorder.error}</ErrorText>

      {canEdit ? (
        <button
          type="button"
          onClick={() => setAdding(true)}
          className="flex items-center gap-3 py-2 text-[17px] text-accent"
        >
          <IconPlus size={22} /> نوع جدید
        </button>
      ) : null}
      <p className="text-[13px] leading-5 text-sub">اگه نوعی رو حذف کنی، جاهای اون «بدون نوع» می‌شن و پاک نمی‌شن.</p>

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
          <input value={newName} onChange={(e) => setNewName(e.target.value)} maxLength={30} aria-label="اسم نوع" className={inputClass} autoFocus />
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="شکل نوع">
            {ICONS.map((ic) => (
              <button
                key={ic.key}
                type="button"
                role="radio"
                aria-checked={newIcon === ic.key}
                onClick={() => setNewIcon(ic.key)}
                className={cx("flex items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-semibold", newIcon === ic.key ? "bg-accent text-on-accent" : "bg-fill text-ink")}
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
        <Button
          variant="danger"
          disabled={rename.pending}
          onClick={() => {
            setDeleting(renaming);
            setRenaming(null);
          }}
        >
          <IconTrash size={20} /> حذف نوع
        </Button>
      </Sheet>

      <Dialog open={deleting !== null} onClose={() => setDeleting(null)} label="حذف نوع">
        <h2 className="text-[17px] font-semibold">نوع «{deleting?.name}» حذف بشه؟</h2>
        <p className="text-[15px] leading-6 text-sub">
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
          <IconTrash size={20} /> حذف نوع
        </Button>
        <Button variant="secondary" onClick={() => setDeleting(null)}>
          انصراف
        </Button>
      </Dialog>
    </>
  );
}
