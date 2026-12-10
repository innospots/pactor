/**
 * 路由 → active 推导与展开集合计算。
 *
 * 组件不订阅路由：宿主把当前路径经 `activePath` 传入，这里按
 * 「精确匹配 → 最长前缀匹配」推导 activeModuleId / activeMenuId。
 * `defaultRoute` 只作为父节点点击目标，不参与 active 匹配。
 */
import type {
  NavigationDefaultExpanded,
  NavigationItem,
  ResolvedNavigationActive,
} from './types.js';
import { normalizeNavigationItems, type NormalizedNavigationItem } from './config.js';

/** 索引项：菜单项 + 父级 / 祖先 / 深度 */
export interface NavigationIndexEntry {
  item: NormalizedNavigationItem;
  parentId: string | null;
  ancestors: string[];
  depth: number;
}

/** 构建 id → 索引项映射（先序；上级优先于子级） */
export function buildNavigationIndex(
  items: readonly NormalizedNavigationItem[],
): Map<string, NavigationIndexEntry> {
  const index = new Map<string, NavigationIndexEntry>();
  const walk = (
    list: readonly NormalizedNavigationItem[],
    parentId: string | null,
    ancestors: string[],
    depth: number,
  ): void => {
    for (const item of list) {
      index.set(item.id, { item, parentId, ancestors, depth });
      if (item.children !== undefined && item.children.length > 0) {
        walk(item.children, item.id, [...ancestors, item.id], depth + 1);
      }
    }
  };
  walk(items, null, [], 0);
  return index;
}

/** 遍历全部菜单项（先序） */
export function walkNavigationItems(
  items: readonly NormalizedNavigationItem[],
  visit: (item: NormalizedNavigationItem, entry: NavigationIndexEntry) => void,
  index = buildNavigationIndex(items),
): void {
  for (const item of items) {
    const entry = index.get(item.id);
    if (entry !== undefined) {
      visit(item, entry);
    }
    if (item.children !== undefined && item.children.length > 0) {
      walkNavigationItems(item.children, visit, index);
    }
  }
}

/** 是否为已知路由的更精确匹配（精确 / 带边界的路径前缀） */
function isPrefixMatch(route: string, activePath: string): boolean {
  if (!activePath.startsWith(route)) {
    return false;
  }
  if (activePath.length === route.length) {
    return true;
  }
  const next = activePath.charAt(route.length);
  return route.endsWith('/') || next === '/' || next === '?' || next === '#';
}

/**
 * 推导 active：
 * 1. 精确匹配某个 `route`（声明顺序优先）
 * 2. 否则取最长匹配前缀的 `route`
 * 3. 无匹配返回 null（不抛错）
 */
export function resolveActive(
  activePath: string | undefined,
  items: readonly NormalizedNavigationItem[],
): ResolvedNavigationActive {
  if (activePath === undefined || activePath === '') {
    return { activeModuleId: null, activeMenuId: null };
  }
  const index = buildNavigationIndex(items);
  const matches: Array<{ entry: NavigationIndexEntry; route: string }> = [];
  walkNavigationItems(
    items,
    (item, entry) => {
      if (typeof item.route === 'string' && item.route !== '') {
        matches.push({ entry, route: item.route });
      }
    },
    index,
  );

  const exact = matches.find((m) => m.route === activePath);
  let matched = exact;
  if (matched === undefined) {
    for (const candidate of matches) {
      if (!isPrefixMatch(candidate.route, activePath)) {
        continue;
      }
      if (
        matched === undefined ||
        candidate.route.length > matched.route.length
      ) {
        matched = candidate;
      }
    }
  }
  if (matched === undefined) {
    return { activeModuleId: null, activeMenuId: null };
  }
  const { entry } = matched;
  return {
    activeModuleId: entry.ancestors[0] ?? entry.item.id,
    activeMenuId: entry.item.id,
  };
}

/** 目标项的全部祖先 id（浅 → 深，不含自身） */
export function collectAncestors(
  items: readonly NormalizedNavigationItem[],
  targetId: string,
): string[] {
  const entry = buildNavigationIndex(items).get(targetId);
  return entry === undefined ? [] : [...entry.ancestors];
}

/** 按 initial 策略计算初始展开集合 */
export function buildDefaultExpanded(
  mode: NavigationDefaultExpanded,
  activePath: string | undefined,
  items: readonly NormalizedNavigationItem[],
): string[] {
  if (mode === 'none') {
    return [];
  }
  const ids = new Set<string>();
  if (mode === 'first-level') {
    for (const item of items) {
      if (item.children !== undefined && item.children.length > 0) {
        ids.add(item.id);
      }
    }
    return [...ids];
  }
  const walk = (list: readonly NormalizedNavigationItem[]): void => {
    for (const item of list) {
      const hasChildren = item.children !== undefined && item.children.length > 0;
      if (hasChildren) {
        ids.add(item.id);
        walk(item.children!);
      }
    }
  };
  if (mode === 'all') {
    walk(items);
    return [...ids];
  }
  // active-path：active 项的全部祖先默认展开；active 自身若为父节点也展开
  const active = resolveActive(activePath, items);
  if (active.activeMenuId !== null) {
    for (const id of collectAncestors(items, active.activeMenuId)) {
      ids.add(id);
    }
  }
  return [...ids];
}

/** 查找菜单项（含子级） */
export function findNavigationItem(
  items: readonly NormalizedNavigationItem[],
  id: string,
): NormalizedNavigationItem | undefined {
  for (const item of items) {
    if (item.id === id) {
      return item;
    }
    if (item.children !== undefined) {
      const found = findNavigationItem(item.children, id);
      if (found !== undefined) {
        return found;
      }
    }
  }
  return undefined;
}

/** 首个带路由的可见叶子项（parentAction=navigate 的兜底跳转目标） */
export function findFirstLeafRoute(
  item: NavigationItem | undefined,
): string | undefined {
  if (item?.children === undefined) {
    return undefined;
  }
  for (const child of item.children) {
    if (child.visible === false) {
      continue;
    }
    if (child.children !== undefined && child.children.length > 0) {
      const nested = findFirstLeafRoute(child);
      if (nested !== undefined) {
        return nested;
      }
      continue;
    }
    if (typeof child.route === 'string' && child.route !== '') {
      return child.route;
    }
  }
  return undefined;
}

/** 把任意 `NavigationItem` 树归一化后做 active 推导（DSL / 测试便捷入口） */
export function resolveActivePath(
  activePath: string | undefined,
  items: readonly NavigationItem[],
): ResolvedNavigationActive {
  return resolveActive(activePath, normalizeNavigationItems(items));
}
