import { notFound } from "next/navigation";
import { connection } from "next/server";
import { ModalFixture } from "./modal-fixture";

/** Isolated browser fixture for shared consumers; never available on the live app. */
export default async function ModalFixturePage() {
  await connection();
  if (process.env.DEV_PAGES !== "1" || process.env.MAIL_MODE !== "mock") notFound();
  return <ModalFixture />;
}
