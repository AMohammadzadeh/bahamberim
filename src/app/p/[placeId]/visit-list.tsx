"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { removeVisitAction } from "@/app/actions/places";
import { IconEdit, IconTrash } from "@/components/icons";
import { Dialog } from "@/components/sheet";
import { useToast } from "@/components/toast";
import { useAction } from "@/components/use-action";
import { type EditableVisit, VisitSheet } from "@/components/visit-sheet";
import { Button, Card, Divider, ErrorText, SectionTitle, Stars } from "@/components/ui";
import { formatDay } from "@/lib/format";
import { WRITE_PROTOCOL } from "@/lib/write-protocol";

interface VisitView extends EditableVisit {
  byName: string | null;
}

/** Earlier visits of a place, newest first, with edit and remove for people who may. */
export function VisitList({
  placeId,
  placeName,
  visits,
  canEdit,
}: {
  placeId: string;
  placeName: string;
  visits: VisitView[];
  canEdit: boolean;
}) {
  const router = useRouter();
  const toast = useToast();
  const [editing, setEditing] = useState<VisitView | null>(null);
  const [removing, setRemoving] = useState<VisitView | null>(null);
  const remove = useAction();

  if (visits.length === 0) return null;

  return (
    <section className="flex flex-col gap-2">
      <SectionTitle>{visits.length > 1 ? "دفعه‌هایی که رفتیم" : "رفتیم"}</SectionTitle>
      <Card>
        {visits.map((v, i) => (
          <div key={v.id}>
            {i > 0 ? <Divider /> : null}
            <div className="flex flex-col gap-1.5 px-4 py-3.5">
              <div className="flex items-center justify-between gap-3">
                <span className="text-[15px] font-semibold">{formatDay(v.visitedOn)}</span>
                <div className="flex items-center gap-3">
                  <Stars value={v.rating} />
                  {canEdit ? (
                    <>
                      <button type="button" aria-label="ویرایش" onClick={() => setEditing(v)} className="text-sub">
                        <IconEdit size={18} />
                      </button>
                      <button type="button" aria-label="حذف" onClick={() => setRemoving(v)} className="text-sub">
                        <IconTrash size={18} />
                      </button>
                    </>
                  ) : null}
                </div>
              </div>
              {v.note ? <p className="whitespace-pre-line text-sm leading-6 text-ink">{v.note}</p> : null}
              {v.byName ? <p className="text-xs text-sub">ثبت‌شده توسط {v.byName}</p> : null}
            </div>
          </div>
        ))}
      </Card>

      {editing ? (
        <VisitSheet key={editing.id} placeId={placeId} placeName={placeName} open onClose={() => setEditing(null)} editing={editing} />
      ) : null}

      <Dialog open={removing !== null} onClose={() => setRemoving(null)} label="حذف این بازدید">
        <h2 className="text-lg font-semibold">این بازدید حذف بشه؟</h2>
        <p className="text-sm leading-6 text-sub">نظر و یادداشت این دفعه پاک می‌شه.</p>
        <ErrorText>{remove.error}</ErrorText>
        <Button
          variant="danger"
          loading={remove.pending}
          onClick={() =>
            removing &&
            remove.run(
              () => removeVisitAction(removing.id, WRITE_PROTOCOL),
              () => {
                setRemoving(null);
                toast("بازدید حذف شد");
                router.refresh();
              },
            )
          }
        >
          حذف
        </Button>
        <Button variant="secondary" onClick={() => setRemoving(null)}>
          انصراف
        </Button>
      </Dialog>
    </section>
  );
}
