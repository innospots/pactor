"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback } from "react";
import { SitemapApp, createHttpHooks } from "pactor-app";

import { allowAllGuard, apiBaseUrl, sitemapSources } from "./config";
import { pactorComponents } from "./components";
import { useLocale } from "./i18n/locale";
import { messages as hostMessages } from "./i18n/messages";

/** HTTP 钩子模块级常量：内联创建会让 SitemapApp 的页面/布局工厂随渲染重建 */
const pactorHttpHooks = createHttpHooks();

export function PactorApp() {
  return (
    <Suspense fallback={null}>
      <PactorAppInner />
    </Suspense>
  );
}

function PactorAppInner() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const router = useRouter();
  const { locale } = useLocale();
  // SSR / 首帧尚未读到浏览器语言时用缺省中文，避免 SitemapApp 重建空转
  const activeLocale = locale ?? "zh-CN";

  // navigate 引用稳定化：内联箭头每次渲染新引用会让布局工厂随导航重建
  const navigate = useCallback((to: string) => router.push(to), [router]);

  return (
    <SitemapApp
      sources={sitemapSources}
      baseUrl={apiBaseUrl}
      pathname={pathname}
      query={Object.fromEntries(searchParams.entries())}
      navigate={navigate}
      guard={allowAllGuard}
      httpAdapter={pactorHttpHooks}
      components={pactorComponents}
      locale={activeLocale}
      defaultLocale="zh-CN"
      // 模块文案表交给运行时：DSL 表达式里的 t('key') 与组件 useI18n() 共用
      messages={{ ...hostMessages[activeLocale] }}
    />
  );
}
