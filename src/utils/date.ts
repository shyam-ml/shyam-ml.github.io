import { siteConfig } from "@/site.config";

export function getFormattedDate(date: Date, options?: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat(siteConfig.lang, {
    ...siteConfig.date.options,
    ...options,
  }).format(date);
}
