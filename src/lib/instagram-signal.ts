/** Keep the add flow independent of the framework's serialized action queue. */
export function instagramInteraction(input: { list: string; attempt: string } & (
  { action: "shown" | "discard" } | { action: "map"; receipt: string }
)) {
  return fetch("/api/instagram/feedback", {
    method: "POST", mode: "same-origin", keepalive: true,
    headers: { "content-type": "application/json" },
    body: JSON.stringify(input),
  });
}
