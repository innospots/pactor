"use client";

/**
 * 页面 DSL 的自定义组件注册表。
 * 这里只登记 starter 保留的通用管理、数据运营、工作台和系统管理组件。
 *
 * 归属约定：
 * - 与业务无关的原语（FilterSelect / I18nText 等）来自 `@pactor-app/ui`；
 * - Nexus 领域区块（资源目录、权限授权看板）来自 `@pactor-app/blocks`；
 * - 仅本应用使用的业务视图（DictionaryEditor / ThemeSettings / 工作台）留在本地。
 */
import { CatalogTree, PermissionGrantPanel } from "@pactor-app/blocks";
import { FilterSelect } from "@pactor-app/ui/components";

import { NavigationShell } from "./layout/navigation-shell";
import { DictionaryEditor } from "./settings/dictionary-editor";
import { ThemeGallery, ThemeSettings } from "./settings/theme-settings";
import {
  WorkbenchAssistant,
  WorkbenchEntry,
  WorkbenchHero,
  WorkbenchHome,
} from "./workbench/workbench-home";

export const pactorComponents: Record<string, unknown> = {
  NavigationShell,
  WorkbenchHome,
  WorkbenchHero,
  WorkbenchEntry,
  WorkbenchAssistant,
  DictionaryEditor,
  ThemeSettings,
  ThemeGallery,
  CatalogTree,
  PermissionGrantPanel,
  FilterSelect,
};
