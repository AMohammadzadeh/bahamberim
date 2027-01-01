import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/session";
import { getDb } from "@/lib/db";
import { selectEdition, type Edition } from "@/lib/design-trial";

async function changeEdition(data: FormData) {
  "use server";
  const user = await requireUser();
  const edition = data.get("edition");
  if (edition !== "current" && edition !== "v1") return;
  await selectEdition(await getDb(), user.id, edition);
  revalidatePath("/", "layout");
}

export function EditionChoice({ edition }: { edition: Edition }) {
  return (
    <form action={changeEdition} className="flex items-center justify-between gap-2 border-b border-line py-1">
      <span>طراحی برنامه</span>
      <button name="edition" value={edition === "v1" ? "current" : "v1"} className="min-h-11 text-[15px] text-accent">
        {edition === "v1" ? "بازگشت به طراحی قبلی" : "امتحان طراحی جدید"}
      </button>
    </form>
  );
}
