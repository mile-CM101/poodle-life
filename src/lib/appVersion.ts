export const APP_VERSION = "0.3.1225.1508";
export const APP_VERSION_LABEL = `Ver ${APP_VERSION}`;

export function compareVersions(current: string, latest: string): number {
  const parse = (v: string) =>
    v
      .replace(/^ver\s*/i, "")
      .replace(/^v/i, "")
      .trim()
      .split(".")
      .map((n) => Number(n) || 0);

  const a = parse(current);
  const b = parse(latest);
  const len = Math.max(a.length, b.length);

  for (let i = 0; i < len; i++) {
    const av = a[i] ?? 0;
    const bv = b[i] ?? 0;
    if (bv > av) return 1; // latest is newer
    if (bv < av) return -1; // current is newer
  }
  return 0; // equal
}
