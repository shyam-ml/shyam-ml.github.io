/** Resolve an internal route or public asset under Astro's configured base. */
export function sitePath(path: string) {
  const base = import.meta.env.BASE_URL.replace(/\/$/, "");
  return `${base}/${path.replace(/^\//, "")}`;
}
