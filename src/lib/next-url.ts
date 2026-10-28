/** Only paths inside the app are allowed as a place to go after signing in. */
export function safeNext(value: string | string[] | undefined | null): string | null {
  const v = Array.isArray(value) ? value[0] : value;
  // Control characters are out: browsers drop tabs and newlines when reading a URL, so "/<tab>/host" would become "//host".
  if (!v || /[\u0000-\u001f\u007f\\]/.test(v)) return null;
  if (!v.startsWith("/") || v.startsWith("//")) return null;
  try {
    const u = new URL(v, "http://local.invalid");
    if (u.origin !== "http://local.invalid") return null;
    return u.pathname + u.search + u.hash;
  } catch {
    return null;
  }
}

export function withNext(path: string, next: string | null): string {
  return next ? `${path}${path.includes("?") ? "&" : "?"}next=${encodeURIComponent(next)}` : path;
}
