"use client";

import { useI18n } from '@pactor-app/runtime';
import {
  resolveI18nText,
  Tree,
  type TreeNodeData,
} from '@pactor-app/ui/components';
import { useMemo, type ReactNode } from 'react';

import { cn } from '../../lib/utils.js';

/** Nexus catalog 节点（`catalog/tree` 接口返回的单节点） */
export interface CatalogTreeNode {
  resourceKey?: string | null;
  /** 已本地化的显示名：纯字符串或 `locale → 文案` */
  displayName?: string | Record<string, string> | null;
  children?: CatalogTreeNode[] | null;
}

export interface CatalogTreeProps {
  /** `catalog/tree` 响应：节点数组、`{ children }` 或 `{ data }` 包装均可 */
  treeData?: unknown;
  /** 关键字过滤（同时匹配资源键与显示名，命中祖先链保留） */
  search?: string;
  className?: string;
  /** 选中节点（传出资源键） */
  onSelect?: (keys: string[]) => void;
  /** 目录为空时的提示文案；缺省使用内置文案 */
  emptyText?: ReactNode;
}

/** 兼容三种下发形态：裸数组 / `{ children }` / `{ data }` */
function normalizeCatalogTreeSource(raw: unknown): CatalogTreeNode[] {
  if (Array.isArray(raw)) {
    return raw as CatalogTreeNode[];
  }
  if (typeof raw === 'object' && raw !== null) {
    const record = raw as Record<string, unknown>;
    if (Array.isArray(record.children)) {
      return record.children as CatalogTreeNode[];
    }
    if (Array.isArray(record.data)) {
      return record.data as CatalogTreeNode[];
    }
  }
  return [];
}

/** catalog 节点 → Tree 节点：资源键缺失的节点直接跳过，显示名回退资源键 */
export function mapCatalogNodes(
  nodes: CatalogTreeNode[] | null | undefined,
  locale: string,
  defaultLocale: string,
): TreeNodeData[] {
  if (!Array.isArray(nodes)) {
    return [];
  }
  const mapped: TreeNodeData[] = [];
  for (const raw of nodes) {
    if (raw == null) {
      continue;
    }
    const key = raw.resourceKey?.trim() ?? '';
    if (key.length === 0) {
      continue;
    }
    const title =
      resolveI18nText(raw.displayName, { locale, defaultLocale }).trim() || key;
    const children = mapCatalogNodes(raw.children, locale, defaultLocale);
    mapped.push({
      key,
      title,
      ...(children.length > 0 ? { children } : {}),
    });
  }
  return mapped;
}

/** 关键字过滤：自身命中或存在命中后代时保留该节点 */
export function filterCatalogTree(nodes: TreeNodeData[], search: string): TreeNodeData[] {
  const query = search.trim().toLowerCase();
  if (query.length === 0) {
    return nodes;
  }
  const filtered: TreeNodeData[] = [];
  for (const node of nodes) {
    const children = node.children != null ? filterCatalogTree(node.children, query) : [];
    const selfMatch =
      node.key.toLowerCase().includes(query) || node.title.toLowerCase().includes(query);
    if (selfMatch || children.length > 0) {
      filtered.push({
        ...node,
        children: children.length > 0 ? children : undefined,
      });
    }
  }
  return filtered;
}

function collectKeys(nodes: TreeNodeData[]): string[] {
  const keys: string[] = [];
  for (const node of nodes) {
    keys.push(node.key);
    if (node.children != null && node.children.length > 0) {
      keys.push(...collectKeys(node.children));
    }
  }
  return keys;
}

/**
 * Nexus 资源目录树。
 *
 * 把 `catalog/tree` 的 `resourceKey` / `displayName` 结构映射为通用 `Tree`
 * 所需的 `key` / `title`，并补齐搜索过滤与默认全展开；节点标题按当前 locale
 * 解析 `displayName`，缺失时回退资源键。
 */
export function CatalogTree({
  treeData,
  search,
  className,
  onSelect,
  emptyText,
}: CatalogTreeProps) {
  const { t, locale, defaultLocale } = useI18n();
  const nodes = useMemo(
    () =>
      filterCatalogTree(
        mapCatalogNodes(normalizeCatalogTreeSource(treeData), locale, defaultLocale),
        search ?? '',
      ),
    [treeData, search, locale, defaultLocale],
  );
  const expandedKeys = useMemo(() => collectKeys(nodes), [nodes]);
  const searching = (search ?? '').trim().length > 0;

  if (nodes.length === 0) {
    return (
      <p className={cn('mt-2 text-sm text-muted-foreground', className)}>
        {emptyText ?? t('pactor.catalogTree.empty')}
      </p>
    );
  }

  return (
    <Tree
      className={cn('min-h-72', className)}
      treeData={nodes}
      defaultExpandedKeys={expandedKeys}
      expandedKeys={searching ? expandedKeys : undefined}
      onSelect={onSelect}
    />
  );
}
