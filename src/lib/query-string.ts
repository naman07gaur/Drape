/** Build a path with query params, dropping empty values and defaults. */
export function hrefWith(
  path: string,
  params: Record<string, string | number | undefined | null>,
  defaults: Record<string, string | number> = {},
): string {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === null || v === "") continue;
    if (defaults[k] !== undefined && String(defaults[k]) === String(v)) continue;
    sp.set(k, String(v));
  }
  const s = sp.toString();
  return s ? `${path}?${s}` : path;
}
