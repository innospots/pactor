"use client";

/**
 * 页面 DSL 的自定义组件注册表。
 *
 * 独立运行（src/frontend/App.tsx）与模块打包（module/client.ts）共用同一份，
 * 避免两处清单漂移；接入 Shell 后由 client-registry 静态注册。
 *
 * 归属约定：
 * - 与业务无关的原语（FilterSelect / I18nText 等）来自 `@pactor-app/ui`；
 * - Nexus 领域区块（资源目录、权限授权看板）来自 `@pactor-app/blocks`；
 * - 通用业务表单（DictionaryEditor）来自 `@pactor-app/blocks`。
 */
import {
  CatalogTree,
  DictionaryEditor,
  PermissionGrantPanel,
} from "@pactor-app/blocks";
import { FilterSelect } from "@pactor-app/ui/components";

import {
  WorkbenchAssistant,
  WorkbenchEntry,
  WorkbenchHero,
} from "./workbench/workbench-home";

export const pactorComponents: Record<string, unknown> = {
  CatalogTree,
  DictionaryEditor,
  FilterSelect,
  PermissionGrantPanel,
  WorkbenchHero,
  WorkbenchEntry,
  WorkbenchAssistant,
};
