import type { EngagementConfig } from "@/site.config";

const SITE_CODE_RE = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i;

export function goatcounterOrigin(siteCode: string): string | undefined {
  const code = siteCode.trim();
  if (!code || !SITE_CODE_RE.test(code)) return undefined;
  return `https://${code}.goatcounter.com`;
}

export function isGiscusConfigured(config: EngagementConfig["giscus"]): boolean {
  return Boolean(
    config.repo.trim() &&
    config.repoId.trim() &&
    config.category.trim() &&
    config.categoryId.trim(),
  );
}

export function normalizeAnalyticsPath(pathname: string): string {
  const clean = pathname.trim() || "/";
  const withLeading = clean.startsWith("/") ? clean : `/${clean}`;
  return withLeading.endsWith("/") ? withLeading : `${withLeading}/`;
}

export function isLocalHostname(hostname: string): boolean {
  const host = hostname.toLowerCase();
  return (
    host === "" ||
    host === "localhost" ||
    host === "127.0.0.1" ||
    host === "0.0.0.0" ||
    host === "::1" ||
    host === "[::1]" ||
    host.endsWith(".local") ||
    host.endsWith(".localhost")
  );
}

export function formatViewCount(rawCount: string): string | undefined {
  const digits = rawCount.replace(/[^\d]/g, "");
  if (!digits) return undefined;
  const numeric = Number.parseInt(digits, 10);
  if (!Number.isFinite(numeric) || numeric < 0) return undefined;
  return `${numeric.toLocaleString("en-US")} ${numeric === 1 ? "view" : "views"}`;
}
