import { resolveRequestLocale } from "@pactor-app/i18n";

/**
 * 宿主语言配置（单一定义）：页面 API 与布局共用，
 * 避免「服务端本地化用一套、Shell 语言用另一套」的漂移。
 */

/** 缺省语言（页面 DSL 与模块文案都以此回退） */
export const DEFAULT_LOCALE = "zh-CN";

/** 支持的语言 + 别名（`zh` → `zh-CN`） */
export const LOCALE_CONFIG: {
  supportedLocales: string[];
  defaultLocale: string;
  aliases: Record<string, string>;
} = {
  supportedLocales: ["zh-CN", "en-US"],
  defaultLocale: DEFAULT_LOCALE,
  aliases: { zh: "zh-CN", en: "en-US" },
};

/** locale 参数非法时需要转 400 的错误码 */
export const INVALID_LOCALE_CODES: string[] = [
  "INVALID_LOCALE",
  "UNSUPPORTED_LOCALE",
  "DUPLICATE_LOCALE_PARAM",
  "LOCALE_CONFLICT",
];

/**
 * 请求语言解析（与页面 API 同一套规则：query → cookie → Accept-Language）。
 * 布局拿不到 query，传 cookie / Accept-Language 即可。
 */
export function resolveShellLocale(input: {
  queryLocale?: string[];
  cookieLocale?: string;
  acceptLanguage?: string;
}): string {
  try {
    return resolveRequestLocale(
      {
        queryLocale: input.queryLocale ?? [],
        cookieLocale: input.cookieLocale,
        acceptLanguage: input.acceptLanguage,
      },
      LOCALE_CONFIG,
    ).locale;
  } catch {
    return DEFAULT_LOCALE;
  }
}
