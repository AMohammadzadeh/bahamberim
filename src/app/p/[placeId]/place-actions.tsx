"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { deletePlaceAction, reopenPlaceAction, restorePlaceAction } from "@/app/actions/places";
import { IconAlert, IconEdit, IconTrash } from "@/components/icons";
import { NavigateButton } from "@/components/navigate-button";
import styles from "@/components/trial/trial.module.css";
import { Dialog, Sheet } from "@/components/sheet";
import { Transfer } from "@/components/transfer";
import { useToast } from "@/components/toast";
import { useAction } from "@/components/use-action";
import { Button, ErrorText, Spacer } from "@/components/ui";
import { VisitSheet } from "@/components/visit-sheet";
import { WRITE_PROTOCOL } from "@/lib/write-protocol";

export function PlaceActions({
  trial, transfer,
  placeId,
  listId,
  name,
  status,
  lat,
  lng,
  can,
}: {
  trial: boolean;
  transfer: Omit<React.ComponentProps<typeof Transfer>, "trial" | "onComplete"> | null;
  placeId: string;
  listId: string;
  name: string;
  status: "todo" | "done";
  lat: number | null;
  lng: number | null;
  can: { edit: boolean; delete: boolean; visit: boolean };
}) {
  const router = useRouter();
  const toast = useToast();
  const [menu, setMenu] = useState(false);
  const [visiting, setVisiting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const reopen = useAction();
  const del = useAction();
  const located = lat != null && lng != null;

  function remove() {
    del.run(
      () => deletePlaceAction(placeId, WRITE_PROTOCOL),
      () => {
        setConfirmDelete(false);
        toast(`«${name}» حذف شد`, {
          action: {
            label: trial ? "بازیابی" : "برگردون",
            onClick: async () => {
              await restorePlaceAction(placeId, WRITE_PROTOCOL);
              router.refresh();
            },
          },
        });
        router.replace(`/l/${listId}`);
        router.refresh();
      },
    );
  }

  const visit = <>
        {status === "todo" && can.visit ? (
          <Button type="button" onClick={() => setVisiting(true)}>
            رفتیم
          </Button>
        ) : null}
        {status === "done" && can.visit ? (
          <Button
            type="button"
            loading={reopen.pending}
            onClick={() =>
              reopen.run(
                () => reopenPlaceAction(placeId, WRITE_PROTOCOL),
                () => {
                  toast("برگشت به لیست «نرفته‌ها»");
                  router.refresh();
                },
              )
            }
          >
            دوباره هم بریم
          </Button>
        ) : null}
  </>;
  const manage = <>
          {can.edit ? (
            <Link href={`/p/${placeId}/edit`} className="inline-flex items-center gap-1.5 text-[15px] text-ink">
              <IconEdit size={20} /> ویرایش
            </Link>
          ) : null}
          {can.delete ? (
            <button type="button" onClick={() => { setMenu(false); setConfirmDelete(true); }} className="inline-flex items-center gap-1.5 text-[15px] text-danger">
              <IconTrash size={20} /> حذف جا
            </button>
          ) : null}
  </>;
  const more = can.edit || can.delete || !!transfer;
  return (
    <>
      <Spacer />
      {trial ? <>
        <ErrorText>{reopen.error}</ErrorText>
        {(located || can.visit || more) && <div className={styles.tools}>
          {located && <NavigateButton name={name} lat={lat as number} lng={lng as number} variant="text" />}
          {visit}
          {more && <button type="button" onClick={() => setMenu(true)} aria-haspopup="dialog" aria-label="گزینه‌های بیشتر">
            <svg aria-hidden width="24" height="24" viewBox="0 0 24 24" fill="currentColor">
              <circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/>
            </svg>
          </button>}
        </div>}
        <Sheet open={menu} onClose={() => setMenu(false)} title={name}>
          <button type="button" className={styles.close} onClick={() => setMenu(false)}>بستن</button>
          <div className={styles.options}>
            {manage}
            {transfer && <Transfer {...transfer} trial onComplete={() => setMenu(false)} />}
          </div>
        </Sheet>
      </> : (
      <div className="sticky bottom-0 -mx-4 flex flex-col gap-2 border-t-[0.67px] border-line bg-page px-4 pt-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <ErrorText>{reopen.error}</ErrorText>
        {visit}
        <div className="flex items-center justify-around py-1">
          {located ? <NavigateButton name={name} lat={lat as number} lng={lng as number} variant="text" /> : null}
          {manage}
        </div>
      </div>)}

      <VisitSheet placeId={placeId} placeName={name} open={visiting} onClose={() => setVisiting(false)} />

      <Dialog open={confirmDelete} onClose={() => setConfirmDelete(false)} label="حذف جا">
        <div className="grid h-14 w-14 place-items-center rounded-full bg-danger-soft text-danger">
          <IconAlert size={28} />
        </div>
        <h2 className="text-[17px] font-semibold">«{name}» از لیست حذف بشه؟</h2>
        <p className="text-[15px] leading-6 text-sub">این جا از لیست همهٔ اعضا حذف می‌شه. تا ۳۰ روز می‌تونی از تنظیمات لیست برش گردونی.</p>
        <ErrorText>{del.error}</ErrorText>
        <Button variant="danger" onClick={remove} loading={del.pending}>
          <IconTrash size={20} /> حذف جا
        </Button>
        <Button variant="secondary" onClick={() => setConfirmDelete(false)}>
          انصراف
        </Button>
      </Dialog>
    </>
  );
}
