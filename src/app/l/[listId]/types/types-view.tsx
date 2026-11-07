"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { addTypeAction, deleteTypeAction, renameTypeAction, reorderTypesAction } from "@/app/actions/lists";
import { IconDrag, IconEdit, IconPlus, IconTrash, TypeIcon } from "@/components/icons";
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

/** DESIGN.md row.height; drag offsets are counted in whole rows. */
const ROW = 76;

interface Drag {
  id: string;
  from: number;
  to: number;
  dy: number;
  startY: number;
}

/** How far a row that is not being dragged moves aside while another row is dragged across it. */
function shift(i: number, drag: Drag | null): number {
  if (!drag || i === drag.from) return 0;
  if (drag.from < drag.to && i > drag.from && i <= drag.to) return -ROW;
  if (drag.to < drag.from && i >= drag.to && i < drag.from) return ROW;
  return 0;
}

export function TypesView({ listId, canEdit, types }: { listId: string; canEdit: boolean; types: TypeRow[] }) {
  const router = useRouter();
  const [renaming, setRenaming] = useState<TypeRow | null>(null);
  const [draft, setDraft] = useState("");
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState("");
  const [newIcon, setNewIcon] = useState<(typeof ICONS)[number]["key"]>("pin");
  const [deleting, setDeleting] = useState<TypeRow | null>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [saving, setSaving] = useState<string[] | null>(null);
  const [announce, setAnnounce] = useState("");
  const dragRef = useRef<Drag | null>(null);
  const rename = useAction();
  const add = useAction();
  const del = useAction();
  const reorder = useAction();

  // While a new order is saving, show it; once the refreshed list arrives the transition ends.
  const rows = reorder.pending && saving ? saving.map((id) => types.find((t) => t.id === id)).filter((t): t is TypeRow => !!t) : types;

  function moveTo(from: number, to: number) {
    if (reorder.pending || from === to || to < 0 || to >= rows.length) return;
    const ids = rows.map((t) => t.id);
    const [moved] = ids.splice(from, 1);
    ids.splice(to, 0, moved);
    setSaving(ids);
    setAnnounce(`«${rows[from].name}» حالا ردیف ${fa(to + 1)} از ${fa(rows.length)}ه.`);
    reorder.run(
      () => reorderTypesAction(listId, ids),
      () => router.refresh(),
    );
  }

  function updateDrag(next: Drag | null) {
    dragRef.current = next;
    setDrag(next);
  }

  return (
    <>
      {rows.length > 0 ? (
        <div>
          {rows.map((t, i) => {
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
            const dragged = drag?.id === t.id;
            return (
              <div
                key={t.id}
                data-type-row
                style={{ transform: `translateY(${dragged ? drag.dy : shift(i, drag)}px)` }}
                className={cx(
                  "relative flex h-[76px] items-center gap-1 after:pointer-events-none after:absolute after:start-[52px] after:end-0 after:bottom-0 after:h-[0.67px] after:bg-line",
                  dragged ? "z-10 bg-fill" : "bg-page",
                  drag && !dragged ? "motion-safe:transition-transform motion-safe:duration-150" : undefined,
                )}
              >
                {canEdit ? (
                  <>
                    <button
                      type="button"
                      aria-label={`ویرایش «${t.name}»`}
                      onClick={() => { setDraft(t.name); setRenaming(t); }}
                      className="flex h-full min-w-0 flex-1 items-center gap-3 text-start"
                    >
                      {content}
                      <IconEdit size={20} className="shrink-0 text-sub" />
                    </button>
                    <button
                      type="button"
                      aria-label={`حذف «${t.name}»`}
                      onClick={() => setDeleting(t)}
                      className="grid size-11 shrink-0 place-items-center text-sub"
                    >
                      <IconTrash size={20} />
                    </button>
                    <button
                      type="button"
                      aria-label={`جابه‌جایی «${t.name}»`}
                      aria-describedby="type-reorder-hint"
                      // aria-disabled, not disabled: disabling would blur the focused handle mid-save, so a
                      // second arrow press would land on <body>. moveTo and onPointerDown already refuse while saving.
                      aria-disabled={reorder.pending}
                      onKeyDown={(e) => {
                        if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
                        e.preventDefault();
                        moveTo(i, e.key === "ArrowUp" ? i - 1 : i + 1);
                      }}
                      onPointerDown={(e) => {
                        if (reorder.pending || e.button !== 0) return;
                        e.currentTarget.setPointerCapture(e.pointerId);
                        updateDrag({ id: t.id, from: i, to: i, dy: 0, startY: e.clientY });
                      }}
                      onPointerMove={(e) => {
                        const d = dragRef.current;
                        if (!d || d.id !== t.id) return;
                        const dy = Math.max(-d.from * ROW, Math.min((rows.length - 1 - d.from) * ROW, e.clientY - d.startY));
                        updateDrag({ ...d, dy, to: d.from + Math.round(dy / ROW) });
                      }}
                      onPointerUp={() => {
                        const d = dragRef.current;
                        updateDrag(null);
                        if (d) moveTo(d.from, d.to);
                      }}
                      onPointerCancel={() => updateDrag(null)}
                      className="grid size-11 shrink-0 cursor-grab touch-none place-items-center text-sub active:cursor-grabbing"
                    >
                      <IconDrag size={20} />
                    </button>
                  </>
                ) : (
                  <div className="flex min-w-0 flex-1 items-center gap-3">{content}</div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <p className="py-4 text-center text-[15px] text-sub">هنوز دسته‌بندی‌ای نداری. یکی اضافه کن.</p>
      )}
      {canEdit ? (
        <>
          <p id="type-reorder-hint" className="sr-only">
            برای جابه‌جایی بکش، یا با کلیدهای بالا و پایین جابه‌جا کن.
          </p>
          <p className="sr-only" aria-live="polite">
            {announce}
          </p>
        </>
      ) : null}
      <ErrorText>{reorder.error}</ErrorText>

      {canEdit ? (
        <button
          type="button"
          onClick={() => setAdding(true)}
          className="flex items-center gap-3 py-2 text-[17px] text-accent"
        >
          <IconPlus size={22} /> دسته‌بندی جدید
        </button>
      ) : null}
      <p className="text-[13px] leading-5 text-sub">اگه دسته‌بندی‌ای رو حذف کنی، جاهاش «بدون دسته‌بندی» می‌شن و پاک نمی‌شن.</p>

      <Sheet open={adding} onClose={() => setAdding(false)} title="دسته‌بندی جدید">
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
          <input value={newName} onChange={(e) => setNewName(e.target.value)} maxLength={30} aria-label="اسم دسته‌بندی" className={inputClass} autoFocus />
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="شکل دسته‌بندی">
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

      <Sheet open={renaming !== null} onClose={() => setRenaming(null)} title="ویرایش">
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
          <input value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={30} aria-label="اسم دسته‌بندی" className={inputClass} autoFocus />
          <ErrorText>{rename.error}</ErrorText>
          <Button type="submit" loading={rename.pending} disabled={!draft.trim()}>
            ذخیره
          </Button>
        </form>
      </Sheet>

      <Dialog open={deleting !== null} onClose={() => setDeleting(null)} label="حذف دسته‌بندی">
        <h2 className="text-[17px] font-semibold">دسته‌بندی «{deleting?.name}» حذف بشه؟</h2>
        <p className="text-[15px] leading-6 text-sub">
          {deleting && deleting.count > 0 ? `${fa(deleting.count)} جای این دسته‌بندی می‌مونن و «بدون دسته‌بندی» می‌شن.` : "جایی توی این دسته‌بندی نیست."}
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
          <IconTrash size={20} /> حذف
        </Button>
        <Button variant="secondary" onClick={() => setDeleting(null)}>
          انصراف
        </Button>
      </Dialog>
    </>
  );
}
