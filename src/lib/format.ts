/** Percent with sensible precision: 37%, 4.4%, 0.27%. */
export function pct(v: number | null | undefined): string {
  if (v === null || v === undefined) return "n/a";
  const p = v * 100;
  if (p === 0) return "0%";
  if (p >= 10) return `${p.toFixed(0)}%`;
  if (p >= 1) return `${p.toFixed(1)}%`;
  return `${p.toFixed(2)}%`;
}

export const int = (n: number) => n.toLocaleString("en-US");

/** "6 Dec" from "2026-12-06". */
export function shortDate(iso: string): string {
  const d = new Date(`${iso.slice(0, 10)}T00:00:00Z`);
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
}
