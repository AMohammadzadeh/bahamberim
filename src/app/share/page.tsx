import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/session";
import { PLACE_NAME_MAX } from "@/lib/place-name";
import { fa } from "@/lib/format";
import { displayName } from "@/lib/people";
import { listHeadingsForUser, listMembers, DEFAULT_TYPES } from "@/lib/core/lists";
import { getDb } from "@/lib/db";
import { withNext } from "@/lib/next-url";
import { withQuery } from "@/lib/filter-params";
import { instagramShare } from "@/lib/instagram-share";
import { PageHeader, Screen } from "@/components/ui";
import { ShareForm } from "./share-form";

export const metadata = { title: "افزودن از اینستاگرام" };

export default async function SharePage({ searchParams }: PageProps<"/share">) {
  const params = await searchParams;
  const url = typeof params.url === "string" ? instagramShare({ url: params.url })?.url : undefined;
  const name = url && typeof params.name === "string" ? params.name.slice(0, PLACE_NAME_MAX) : "";
  const invalid = Boolean(params.invalid || (params.url && !url));
  const user = await getCurrentUser();
  if (!user?.name) {
    const next = withQuery("/share", { url, name, invalid: invalid ? "1" : undefined });
    redirect(withNext(user ? "/onboarding/name" : "/signin", next));
  }

  const db = await getDb();
  const lists = await listHeadingsForUser(db, user.id, "add");
  // Only fetch member names when a personal or shared name would be ambiguous.
  const destinations = await Promise.all(lists.map(async ({ id, name }, index) => {
    if (!lists.some(other => other.id !== id && other.name === name)) return { id, name };
    const members = await listMembers(db, user.id, id);
    const others = members.filter(m => m.userId !== user.id).map(m => displayName(m.name));
    return { id, name: `${fa(index + 1)}. ${name} · ${others.join("، ") || "فقط تو"}` };
  }));
  const current = lists.find(list => list.id === params.list);
  return (
    <Screen>
      <PageHeader title="افزودن از اینستاگرام" backHref={current ? `/l/${current.id}/add` : "/lists"} />
      <ShareForm
        key={JSON.stringify([url, name, current?.id])}
        lists={destinations}
        preferred={current?.id}
        initial={{ url: url ?? "", name, invalid }}
        defaultTypes={DEFAULT_TYPES.map(({ name, icon }) => ({ name, icon }))}
      />
    </Screen>
  );
}
