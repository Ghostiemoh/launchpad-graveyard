/** Comma list from an env var; unset or blank means "use the default". */
export function parseList(v: string | undefined): string[] | undefined {
  const items = v?.split(",").map((s) => s.trim()).filter(Boolean) ?? [];
  return items.length ? items : undefined;
}
