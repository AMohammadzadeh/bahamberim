import { recordLanding } from "@/lib/product-event-request";

/** No client payload is accepted; only validated server-issued cookie context is recorded. */
export async function POST(): Promise<Response> {
  await recordLanding();
  return new Response(null, { status: 204 });
}
