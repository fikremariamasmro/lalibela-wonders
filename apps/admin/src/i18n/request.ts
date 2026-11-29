import { getRequestConfig } from "next-intl/server";
import { DEFAULT_LOCALE } from "@lalibela/site-config";
const LOCALES = ["en"] as const;
const isAdminLocale = (value: string | undefined): value is (typeof LOCALES)[number] => (LOCALES as readonly string[]).includes(value ?? "");

/** Interface text for the request's language; content comes from the API in that language. */
export default getRequestConfig(async ({ requestLocale }) => {
  const requested = await requestLocale;
  const locale = isAdminLocale(requested) ? requested : DEFAULT_LOCALE;
  return { locale, messages: (await import(`../../messages/${locale}.json`)).default };
});
