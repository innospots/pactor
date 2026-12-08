import type { ComponentType } from 'react';

import type { ActionHandler } from '@pactor-app/runtime';

/** 模块文案表：locale → 扁平 `key → 文案`（与 i18n 上下文同一套 key 空间） */
export type ModuleMessageTable = Record<string, Record<string, string>>;

export type ModuleExtensionBundle = {
  components?: Record<string, ComponentType<unknown>>;
  actions?: Record<string, ActionHandler>;
  /**
   * 模块客户端文案（`src/frontend/i18n/messages.ts` 的 `messages`）。
   * Shell 合并后交给 SitemapApp，供 DSL 表达式 `t('key')` 与组件
   * `useI18n()` 共用；不提供时模块页面里的 `t()` 只能拿到原始 key。
   */
  messages?: ModuleMessageTable;
};

function mergeExtensionRecord<T>(
  extensions: Record<string, ModuleExtensionBundle>,
  pick: (bundle: ModuleExtensionBundle) => Record<string, T> | undefined,
  label: string,
): Record<string, T> {
  const merged: Record<string, T> = {};
  for (const [moduleId, bundle] of Object.entries(extensions)) {
    for (const [key, value] of Object.entries(pick(bundle) ?? {})) {
      const namespacedKey = `${moduleId}/${key}`;
      if (merged[namespacedKey] || merged[key]) {
        console.warn(
          `[shell] ${label}注册冲突：${key}（模块 ${moduleId}），已使用命名空间键 ${namespacedKey}`,
        );
      }
      merged[namespacedKey] = value;
      merged[key] ??= value;
    }
  }
  return merged;
}

export function mergeModuleComponents(
  extensions: Record<string, ModuleExtensionBundle>,
): Record<string, ComponentType<unknown>> {
  return mergeExtensionRecord(
    extensions,
    (b) => b.components as Record<string, ComponentType<unknown>>,
    '组件',
  );
}

export function mergeModuleActions(
  extensions: Record<string, ModuleExtensionBundle>,
): Record<string, ActionHandler> {
  return mergeExtensionRecord(extensions, (b) => b.actions, '动作');
}

/**
 * 合并各模块文案表：先铺缺省语言（保证未翻译 key 有回退），再用当前语言覆盖。
 *
 * key 空间与运行时 i18n 一致（扁平点分 key）。多个模块声明同名 key 时
 * 后装配的模块生效，值不同则告警，便于尽早发现 `common.*` 这类通用 key 的漂移。
 */
export function mergeModuleMessages(
  extensions: Record<string, ModuleExtensionBundle>,
  locale: string,
  defaultLocale = 'zh-CN',
): Record<string, string> {
  const locales = locale === defaultLocale ? [defaultLocale] : [defaultLocale, locale];
  const merged: Record<string, string> = {};
  for (const candidate of locales) {
    // 同一语言层内跨模块去重：语言层之间（缺省 → 当前）是正常覆盖，不告警
    const owners = new Map<string, string>();
    for (const [moduleId, bundle] of Object.entries(extensions)) {
      const table = bundle.messages?.[candidate];
      if (!table) continue;
      for (const [key, value] of Object.entries(table)) {
        const owner = owners.get(key);
        if (owner !== undefined && owner !== moduleId && merged[key] !== value) {
          console.warn(
            `[shell] 文案冲突：${key}（模块 ${moduleId} 与 ${owner} 的 ${candidate} 文案不同），以后装配模块为准`,
          );
        }
        owners.set(key, moduleId);
        merged[key] = value;
      }
    }
  }
  return merged;
}
