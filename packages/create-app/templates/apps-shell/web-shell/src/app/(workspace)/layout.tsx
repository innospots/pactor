// 模块自带样式：装配器按各模块 manifest 的 styles 生成 import。
import "@generated/pactor/module-styles";

// 皮肤 / 主题令牌由 Shell 统一提供（晨雾奶芙）：皮肤系统的默认基底，
// 用户选择预置皮肤后由 @pactor-app/theme 注入的样式覆盖。
import "@/modules/styles/theme.css";

// AppShell 外壳与 SkinSwitcher 样式。
import "@pactor-app/shell/styles.css";

import { cookies, headers } from "next/headers";

import { resolveShellLocale } from "@/backend/locale";
import { WorkspaceShell } from "@/frontend/WorkspaceShell";

/**
 * 工作区 layout 挂载 WorkspaceShell（AppShell + PactorShellHost，跨导航常驻）。
 * 具体 URL 是否合法由 [...slug] page 在服务端用装配路由表校验。
 *
 * 这里只解析「当前语言」交给 Shell：模块文案由各模块 `extensions.messages`
 * 随 client entry 上送，Shell 按该 locale 合并后注入运行时 i18n——
 * 因此页面 DSL 表达式里的 `t('key')` 与组件 `useI18n()` 都能命中模块文案。
 */
export default async function WorkspaceLayout({ children }: LayoutProps<"/">) {
  const [cookieStore, headerStore] = await Promise.all([cookies(), headers()]);
  const locale = resolveShellLocale({
    cookieLocale: cookieStore.get("locale")?.value,
    acceptLanguage: headerStore.get("accept-language") ?? undefined,
  });

  return (
    <>
      <WorkspaceShell locale={locale} />
      {children}
    </>
  );
}
