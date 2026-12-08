"use client";

import { useI18n } from "@pactor-app/runtime";
import type { ReactNode } from "react";

/**
 * 国际化线协议文案：API / 服务端下发字段既可能是纯字符串，
 * 也可能是 `locale → 文案` 的映射（Nexus `I18nObject`）。
 */
export type I18nValue = string | Record<string, string> | null | undefined;

export interface ResolveI18nTextOptions {
  /** 当前 locale（如 `zh-CN`） */
  locale: string;
  /** 缺省 locale（如 `zh-CN`），当前 locale 未命中时回退 */
  defaultLocale: string;
  /** 额外优先尝试的 locale（按顺序，先于 locale 自身） */
  preferredLocales?: readonly string[];
}

function pick(mapping: Record<string, string>, locale: string): string {
  const value = mapping[locale];
  return value != null && value.trim().length > 0 ? value.trim() : "";
}

/**
 * 解析线协议文案为展示字符串。
 *
 * 匹配顺序：`preferredLocales` → `locale` → `locale` 主语言 → 同主语言的
 * 其他 locale（如 `zh-HK` 命中 `zh-CN`）→ `defaultLocale` → `defaultLocale`
 * 主语言 → 任意首个非空值；全部缺失时返回空串。
 * 纯字符串原样返回，因此可安全用于「历史纯字符串 + 新 I18nObject」混合数据。
 */
export function resolveI18nText(
  value: I18nValue,
  { locale, defaultLocale, preferredLocales = [] }: ResolveI18nTextOptions,
): string {
  if (value == null) {
    return "";
  }
  if (typeof value === "string") {
    return value;
  }
  const primaryLanguage = locale.split("-")[0];
  const candidates = [...preferredLocales, locale, primaryLanguage];
  for (const candidate of candidates) {
    const text = pick(value, candidate);
    if (text.length > 0) {
      return text;
    }
  }
  for (const [key, text] of Object.entries(value)) {
    if (key.split("-")[0] === primaryLanguage && text != null && text.trim().length > 0) {
      return text.trim();
    }
  }
  for (const candidate of [defaultLocale, defaultLocale.split("-")[0]]) {
    const text = pick(value, candidate);
    if (text.length > 0) {
      return text;
    }
  }
  for (const candidate of Object.values(value)) {
    if (candidate != null && candidate.trim().length > 0) {
      return candidate.trim();
    }
  }
  return "";
}

export interface I18nTextProps {
  /** 线协议文案：纯字符串或 `locale → 文案` 映射 */
  value?: I18nValue;
  /** 覆盖当前 locale（缺省取运行时 i18n 上下文） */
  locale?: string;
  /** 覆盖缺省 locale（缺省取运行时 i18n 上下文） */
  defaultLocale?: string;
  /** 额外优先尝试的 locale，按顺序先于 `locale` */
  preferredLocales?: readonly string[];
  /** 解析结果为空时的占位内容 */
  fallback?: ReactNode;
}

/**
 * 只读场景（表格单元格 / 详情 / 选项文案）的国际化文案渲染。
 * 与 `$localizedText` 不同：面向宿主 API 返回的 `I18nObject` 字段，
 * 不参与 DSL 求值，可直接在自定义组件与 DSL 中按 `type: I18nText` 使用。
 */
export function I18nText({
  value,
  locale,
  defaultLocale,
  preferredLocales,
  fallback = null,
}: I18nTextProps) {
  const i18n = useI18n();
  const text = resolveI18nText(value, {
    locale: locale ?? i18n.locale,
    defaultLocale: defaultLocale ?? i18n.defaultLocale,
    preferredLocales,
  });
  return <>{text.length > 0 ? text : fallback}</>;
}
