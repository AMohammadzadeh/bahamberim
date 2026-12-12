import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/session";
import { listHeadingsForUser, DEFAULT_TYPES } from "@/lib/core/lists";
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
  const name = url && typeof params.name === "string" ? params.name.slice(0, 120) : "";
  const invalid = Boolean(params.invalid || (params.url && !url));
  const user = await getCurrentUser();
  if (!user?.name) {
    const next = withQuery("/share", { url, name, invalid: invalid ? "1" : undefined });
    redirect(withNext(user ? "/onboarding/name" : "/signin", next));
  }

  const lists = await listHeadingsForUser(await getDb(), user.id, "add");
  const current = lists.find(list => list.id === params.list);
  return (
    <Screen>
      <PageHeader title="افزودن از اینستاگرام" backHref={current ? `/l/${current.id}/add` : "/lists"} />
      <ShareForm
        key={JSON.stringify([url, name, current?.id])}
        lists={lists.map(({ id, name }) => ({ id, name }))}
        preferred={current?.id}
        initial={{ url: url ?? "", name, invalid }}
        defaultTypes={DEFAULT_TYPES.map(({ name, icon }) => ({ name, icon }))}
      />
    </Screen>
  );
}
