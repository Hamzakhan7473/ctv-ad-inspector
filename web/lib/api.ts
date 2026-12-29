export function apiUrl(
  path: string,
  base = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000",
): string {
  const normalizedBase = base.replace(/\/$/, "");
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  return `${normalizedBase}${normalizedPath}`;
}
