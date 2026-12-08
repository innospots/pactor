"use client";

import { AppShell, PactorShellHost } from "@pactor-app/shell/client";

import { moduleExtensions } from "@generated/pactor/client-registry";

/**
 * 工作区外壳：sitemap 模式（菜单/布局由 Pactor DSL 布局链承担）。
 *
 * 业务组件与文案都由各模块的 client entry 注册（extensions.components /
 * extensions.messages）；这里只负责把装配产物和当前语言交给 PactorShellHost。
 */
export function WorkspaceShell({ locale }: { locale: string }) {
  return (
    <AppShell
      menu={{ mode: "sitemap" }}
      layout={{ variant: "side-fixed" }}
      renderSubApp={() => (
        <PactorShellHost extensions={moduleExtensions} locale={locale} />
      )}
    />
  );
}
