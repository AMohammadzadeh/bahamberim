import type { Metadata } from "next";
import Link from "next/link";
import { PlaceThumb } from "@/components/place-card";
import { Chip, EmptyState, PageHeader, Screen, Stars } from "@/components/ui";
import { visitHistory } from "@/lib/core/visits";
import { fa, formatDay } from "@/lib/format";
import { loadList } from "@/lib/list-page";
import { withQuery } from "@/lib/filter-params";
import { listTypesFor } from "@/lib/core/types";
import { typeScale } from "@/lib/type-colors";

export const metadata: Metadata = { title: "رفته‌ها" };

/** Visited history (DESIGN.md): "N جا رو با هم رفتیم" and the places; date and stars; counts by type. */
export default async function VisitedPage({ params, searchParams }: PageProps<"/l/[listId]/visited">) {
  const { listId } = await params;
  const sp = await searchParams;
  const typeId = typeof sp.type === "string" && /^[\w-]{1,64}$/.test(sp.type) ? sp.type : undefined;
  const { user, db, access } = await loadList(listId);
  const [history, all, types] = await Promise.all([
    visitHistory(db, user.id, listId, { typeId }),
    visitHistory(db, user.id, listId),
    listTypesFor(db, user.id, listId),
  ]);
  const base = `/l/${listId}/visited`;

  return (
    <Screen className="gap-0">
      <PageHeader title="رفته‌ها" backHref={`/l/${listId}`} />

      {all.entries.length === 0 ? (
        <EmptyState title="هنوز جایی نرفتید" text="وقتی جایی رو رفتید و «رفتیم» رو بزنید، اینجا جمع می‌شه تا یادتون بمونه." />
      ) : (
        <>
          <div className="flex flex-col gap-1 pt-4">
            <h2 className="text-[28px] font-semibold leading-snug">{fa(all.placesVisited)} جا رو با هم رفتیم</h2>
            <p className="wrap-anywhere text-[15px] text-sub">از وقتی لیست «<bdi>{access.personalName ?? access.list.name}</bdi>» رو ساختیم</p>
            <p className="text-[15px] text-sub">{all.byType.map((t) => `${fa(t.count)} ${t.name}`).join(" · ")}</p>
          </div>

          <div className="-mx-4 mt-3 flex gap-2 overflow-x-auto border-b-[0.67px] border-line px-4 py-2.5 [scrollbar-width:none]">
            <Chip href={base} selected={!typeId}>
              همه
            </Chip>
            {types.map((t) => (
              <Chip key={t.id} href={withQuery(base, { type: t.id })} selected={typeId === t.id}>
                {t.name}
              </Chip>
            ))}
          </div>

          {history.entries.length === 0 ? (
            <p className="py-6 text-center text-[15px] text-sub">با این دسته‌بندی، جایی نرفتید.</p>
          ) : (
            <ul className="-mx-4">
              {history.entries.map((e) => (
                <li key={e.visitId}>
                  <Link href={`/p/${e.placeId}`} className="flex h-[76px] items-center gap-2.5 ps-2.5 active:bg-fill">
                    <PlaceThumb icon={e.typeIcon} scale={typeScale(types, e.typeId)} />
                    <div className="flex h-full min-w-0 flex-1 flex-col justify-center border-b-[0.67px] border-line pe-2.5">
                      <h3 className="truncate text-[17px] font-semibold">{e.placeName}</h3>
                      <div className="flex items-center justify-between gap-3">
                        <span className="truncate text-[15px] text-sub">{[e.typeName, formatDay(e.visitedOn)].filter(Boolean).join(" · ")}</span>
                        <Stars value={e.rating} size={13} />
                      </div>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </Screen>
  );
}
