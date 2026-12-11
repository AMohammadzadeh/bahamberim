import { config } from "@/lib/config";
import { requireUser } from "@/lib/session";
import { AddObserver } from "./observer";

export default async function AddLayout({ children, params }: LayoutProps<"/l/[listId]/add">) {
  if (!config.productEvents) return children;
  const { listId } = await params;
  return <AddObserver userId={(await requireUser()).id} listId={listId}>{children}</AddObserver>;
}
