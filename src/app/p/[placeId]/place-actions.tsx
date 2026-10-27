"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { deletePlaceAction, reopenPlaceAction, restorePlaceAction } from "@/app/actions/places";
import { IconAlert } from "@/components/icons";
import { NavigateButton } from "@/components/navigate-sheet";
import { Dialog } from "@/components/sheet";
import { useToast } from "@/components/toast";
import { useAction } from "@/components/use-action";
import { Button, ErrorText, Spacer, TextLink } from "@/components/ui";
import { VisitSheet } from "@/components/visit-sheet";

export function PlaceActions({
  placeId,
  listId,
  name,
  status,
  lat,
  lng,
  can,
}: {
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
  const [visiting, setVisiting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const reopen = useAction();
  const del = useAction();
  const located = lat != null && lng != null;

  function remove() {
    del.run(
      () => deletePlaceAction(placeId),
      () => {
        setConfirmDelete(false);
        toast(`«${name}» حذف شد`, {
          action: {
            label: "برگردون",
            onClick: async () => {
              await restorePlaceAction(placeId);
              router.refresh();
            },
          },
        });
        router.replace(`/l/${listId}`);
        router.refresh();
      },
    );
  }

  return (
    <>
      <Spacer />
      <ErrorText>{reopen.error}</ErrorText>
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
              () => reopenPlaceAction(placeId),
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
      {located ? <NavigateButton name={name} lat={lat as number} lng={lng as number} variant="secondary" /> : null}

      <div className="flex items-center justify-center gap-6 pt-1">
        {can.edit ? (
          <Link href={`/p/${placeId}/edit`} className="px-2 py-2 text-sm font-medium text-sub">
            ویرایش
          </Link>
        ) : null}
        {can.delete ? (
          <TextLink tone="sub" onClick={() => setConfirmDelete(true)}>
            حذف
          </TextLink>
        ) : null}
      </div>

      <VisitSheet placeId={placeId} placeName={name} open={visiting} onClose={() => setVisiting(false)} />

      <Dialog open={confirmDelete} onClose={() => setConfirmDelete(false)} label="حذف جا">
        <div className="grid h-14 w-14 place-items-center rounded-full bg-danger-soft text-danger">
          <IconAlert size={28} />
        </div>
        <h2 className="text-[19px] font-bold">«{name}» حذف بشه؟</h2>
        <p className="text-sm leading-6 text-sub">این جا از لیست همه‌ی اعضا پاک می‌شه. تا ۳۰ روز می‌تونی برش گردونی.</p>
        <ErrorText>{del.error}</ErrorText>
        <Button variant="danger" onClick={remove} loading={del.pending}>
          حذف
        </Button>
        <Button variant="secondary" onClick={() => setConfirmDelete(false)}>
          بیخیال
        </Button>
      </Dialog>
    </>
  );
}
