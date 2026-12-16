"use client";

/**
 * 页面 DSL 的自定义组件注册表。
 *
 * 独立运行（src/frontend/App.tsx）与模块打包（module/client.ts）共用同一份，
 * 避免两处清单漂移；接入 Shell 后由 client-registry 静态注册。
 *
 * 归属约定：
 * - ui 内置组件（FilterSelect / I18nText 等）由 ui 默认注册表提供，无需在此登记；
 * - Nexus 领域区块（资源目录、权限授权看板）来自 `@pactor-app/blocks`；
 * - 通用业务表单（DictionaryEditor）来自 `@pactor-app/blocks`。
 */
import {
  CatalogTree,
  DictionaryEditor,
  PermissionGrantPanel,
} from "@pactor-app/blocks";
import { AppearanceStudioPanel } from "./appearance-studio";
import {
  WorkbenchAssistant,
  WorkbenchEntry,
  WorkbenchHero,
} from "./workbench/workbench-home";

export const pactorComponents: Record<string, unknown> = {
  AppearanceStudio: AppearanceStudioPanel,
  CatalogTree,
  DictionaryEditor,
  PermissionGrantPanel,
  WorkbenchHero,
  WorkbenchEntry,
  WorkbenchAssistant,
};
