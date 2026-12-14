// 模块 client 入口：Shell 装配器生成 client-registry.ts 时静态 import
// "<pkg>/client"，要求此处具名导出 extensions（components / actions / messages）。
//
// 组件清单与独立运行共用 src/frontend/components 的 registry；
// 文案表与独立运行共用 src/frontend/i18n/messages，供 DSL `t('key')`
// 与组件 `useI18n()` 使用（Shell 按当前 locale 合并各模块文案）；
// 样式由 esbuild 抽成 client/index.css，Shell 通过 "<pkg>/styles.css" 引入。
import "../src/frontend/styles/starter-pages.css";
import "@pactor-app/appearance/styles.css";

import { pactorComponents } from "../src/frontend/components";
import { messages } from "../src/frontend/i18n/messages";

export const extensions = {
  components: pactorComponents,
  actions: {},
  messages,
};
