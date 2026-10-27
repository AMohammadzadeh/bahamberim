import type { Metadata } from "next";
import Link from "next/link";
import { PlaceThumb } from "@/components/place-card";
import { Card, Chip, EmptyState, PageHeader, Screen, Stars } from "@/components/ui";
import { IconCheck } from "@/components/icons";
import { visitHistory } from "@/lib/core/visits";
import { fa, formatDay } from "@/lib/format";
import { loadList } from "@/lib/list-page";
import { withQuery } from "@/lib/filter-params";
import { listTypesFor } from "@/lib/core/types";

export const metadata: Metadata = { title: "رفته‌ایم" };

export default async function VisitedPage({ params, searchParams }: PageProps<"/l/[listId]/visited">) {
  const { listId } = await params;
  const sp = await searchParams;
  const typeId = typeof sp.type === "string" && /^[\w-]{1,64}$/.test(sp.type) ? sp.type : undefined;
  const { user, db, access } = await loadList(listId);
  const [history, types] = await Promise.all([visitHistory(db, user.id, listId, { typeId }), listTypesFor(db, user.id, listId)]);
  const base = `/l/${listId}/visited`;
  const all = await visitHistory(db, user.id, listId);

  return (
    <Screen>
      <PageHeader title="رفته‌ایم" backHref={`/l/${listId}`} />

      {all.entries.length === 0 ? (
        <EmptyState
          icon={<IconCheck size={56} strokeWidth={2.4} />}
          title="هنوز جایی نرفتید"
          text="وقتی جایی رو رفتید و «رفتیم» رو بزنید، اینجا جمع می‌شه تا یادتون بمونه."
        />
      ) : (
        <>
          <div className="flex flex-col gap-1.5 rounded-[28px] bg-accent px-5 py-5 text-white shadow-card">
            <p className="text-[22px] font-bold">{fa(all.placesVisited)} جا رو با هم رفتیم</p>
            <p className="text-[13px] text-white/80">از وقتی لیست «{access.list.name}» رو ساختیم</p>
            <div className="flex flex-wrap gap-2 pt-1.5">
              {all.byType.map((t) => (
                <span key={t.typeId ?? "none"} className="rounded-full bg-white/20 px-3 py-1 text-xs font-medium">
                  {fa(t.count)} {t.name}
                </span>
              ))}
            </div>
          </div>

          <div className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none]">
            <Chip href={base} selected={!typeId}>همه</Chip>
            {types.map((t) => (
              <Chip key={t.id} href={withQuery(base, { type: t.id })} selected={typeId === t.id}>
                {t.name}
              </Chip>
            ))}
          </div>

          {history.entries.length === 0 ? (
            <p className="py-6 text-center text-sm text-sub">با این نوع، جایی نرفتید.</p>
          ) : (
            <ul className="flex flex-col gap-3">
              {history.entries.map((e, i) => (
                <li key={e.visitId}>
                  <Link href={`/p/${e.placeId}`}>
                    <Card className="flex items-center gap-3.5 p-3.5 active:scale-[0.99]">
                      <PlaceThumb icon={e.typeIcon} tone={i} />
                      <div className="min-w-0 flex-1">
                        <h3 className="truncate text-base font-bold">{e.placeName}</h3>
                        <p className="truncate text-xs text-sub">{[e.typeName, formatDay(e.visitedOn)].filter(Boolean).join(" · ")}</p>
                        <div className="mt-1">
                          <Stars value={e.rating} size={14} />
                        </div>
                        {e.note ? <p className="mt-1 line-clamp-2 text-xs leading-5 text-chip-ink">{e.note}</p> : null}
                      </div>
                    </Card>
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
