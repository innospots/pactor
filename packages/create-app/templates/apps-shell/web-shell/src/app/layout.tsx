import type { Metadata } from "next";

import type { AppearanceSettings } from "@pactor-app/appearance";
import { fileSettingsStore } from "@pactor-app/appearance/server";
import { SkinHeadScript } from "@pactor-app/shell/client";

import "./globals.css";
// 聚合样式入口（ui → blocks → chart → chat）：模块页面
// 使用 chart 组件，必须引入聚合样式而不是仅 ui 分表。
import "pactor-app/styles.css";
// 外观设置面板样式（general-app 的 /appearance 页使用）
import "@pactor-app/appearance/styles.css";

export const metadata: Metadata = {
  title: "InnoSpots Web Shell",
  description: "统一 Pactor 模块化 Web 入口",
};

/** 外观设置与「外观设置」页 / 模块 API 同源；缺省走宿主基础样式 */
const appearanceStore = fileSettingsStore(
  process.env.PACTOR_APPEARANCE_FILE ?? ".data/appearance.json",
);

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const saved = (await appearanceStore.read()) as AppearanceSettings | null;
  const skin = saved?.appearance?.theme ?? null;
  const mode = saved?.appearance?.colorMode;

  return (
    <html lang="zh-CN" suppressHydrationWarning className="h-full antialiased">
      <head>
        {/*
          首屏防闪烁：以服务端保存的外观设置为准。
          skin=null 表示明确不使用任何皮肤（Pactor 基础样式），会覆盖
          localStorage 里的旧 pactor.theme；没有配置文件时才沿用持久化偏好。
        */}
        <SkinHeadScript
          {...(saved ? { skin, ...(mode ? { mode } : {}) } : {})}
        />
      </head>
      <body className="flex min-h-full flex-col bg-zinc-50 text-zinc-900">
        {children}
      </body>
    </html>
  );
}
