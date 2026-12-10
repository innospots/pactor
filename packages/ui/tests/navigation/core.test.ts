// @vitest-environment jsdom
/**
 * 导航内核单测（tasks 2.4 / 3.5）：
 * 配置归一化、active 推导、展开集合、reducer 与持久化。
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  defaultNavigationConfig,
  normalizeNavigationConfig,
  normalizeNavigationItems,
} from '../../src/ui/navigation/config.js';
import {
  buildDefaultExpanded,
  collectAncestors,
  resolveActive,
} from '../../src/ui/navigation/resolve.js';
import {
  createInitialNavigationState,
  navigationReducer,
  navigationStorageKey,
  readPersistedDisplayState,
  writePersistedDisplayState,
} from '../../src/ui/navigation/state.js';
import type { NavigationItem } from '../../src/ui/navigation/types.js';

function ids(items: ReadonlyArray<{ id: string }>): string[] {
  return items.map((item) => item.id);
}

const TREE: NavigationItem[] = [
  {
    id: 'system',
    type: 'module',
    label: '系统',
    children: [
      {
        id: 'users',
        label: '用户',
        route: '/system/users',
        children: [{ id: 'user-detail', label: '详情', route: '/system/users/detail' }],
      },
      { id: 'roles', label: '角色', route: '/system/roles' },
    ],
  },
  { id: 'home', type: 'module', label: '首页', route: '/home' },
];

describe('normalizeNavigationConfig', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('缺省配置落到 Expanded / tree / middle / hover / expand-secondary / card', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const normalized = normalizeNavigationConfig(undefined);

    expect(normalized).toEqual(defaultNavigationConfig);
    expect(normalized.layout).toBe('expanded');
    expect(normalized.expanded.presentation.type).toBe('tree');
    expect(normalized.expanded.presentation.tree.indent).toBe(16);
    expect(normalized.expanded.defaultExpanded).toBe('active-path');
    expect(normalized.interaction.openDelay).toBe(150);
    expect(normalized.interaction.closeDelay).toBe(250);
    expect(normalized.secondaryPanel.variant).toBe('card');
    expect(warn).not.toHaveBeenCalled();
  });

  it('非法枚举 / 数值回退默认，并只输出一次合并告警', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const normalized = normalizeNavigationConfig({
      layout: 'sidebar' as never,
      expanded: {
        presentation: { tree: { indent: 13 as never, style: 'zigzag' as never } },
      },
      interaction: { trigger: 'double-click' as never, openDelay: -1 },
    });

    expect(normalized.layout).toBe('expanded');
    expect(normalized.expanded.presentation.tree.indent).toBe(16);
    expect(normalized.expanded.presentation.tree.style).toBe('indent');
    expect(normalized.interaction.trigger).toBe('hover');
    expect(normalized.interaction.openDelay).toBe(150);
    expect(warn).toHaveBeenCalledTimes(1);
    const message = String(warn.mock.calls[0]?.[0]);
    expect(message).toContain('layout');
    expect(message).toContain('openDelay');
  });

  it('忽略未知字段', () => {
    const normalized = normalizeNavigationConfig({
      unknown: true,
      expanded: { mystery: 1 },
    } as never);
    expect('unknown' in normalized).toBe(false);
    expect('mystery' in normalized.expanded).toBe(false);
  });
});

describe('normalizeNavigationItems', () => {
  it('过滤 visible:false 及其后代，并保留其余项', () => {
    const items = normalizeNavigationItems([
      { id: 'a', label: 'A' },
      { id: 'b', label: 'B', visible: false, children: [{ id: 'b1' }] },
      { id: 'c', label: 'C' },
    ]);
    expect(ids(items)).toEqual(['a', 'c']);
  });

  it('同层按 order 稳定排序，缺省 order=0', () => {
    const items = normalizeNavigationItems([
      { id: 'a', order: 2 },
      { id: 'b', order: 1 },
      { id: 'c', order: 1 },
      { id: 'd' },
    ]);
    expect(ids(items)).toEqual(['d', 'b', 'c', 'a']);
  });

  it('空分组隐藏；有子级的分组保留；type 缺省为 item', () => {
    const items = normalizeNavigationItems([
      { id: 'g0', type: 'group', label: '空组' },
      { id: 'g1', type: 'group', label: '组', children: [{ id: 'i1' }] },
      { id: 'x' },
    ]);
    expect(ids(items)).toEqual(['g1', 'x']);
    expect(items[1]?.type).toBe('item');
    expect(items[0]?.children?.[0]?.type).toBe('item');
  });

  it('同层 id 重复时重命名并告警', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const items = normalizeNavigationItems([{ id: 'a' }, { id: 'a' }]);
    expect(items[0]?.id).toBe('a');
    expect(items[1]?.id).not.toBe('a');
    expect(warn).toHaveBeenCalledTimes(1);
    vi.restoreAllMocks();
  });
});

describe('resolveActive', () => {
  it('精确匹配优先于前缀匹配', () => {
    const items = normalizeNavigationItems([
      {
        id: 'm',
        type: 'module',
        route: '/docs',
        children: [{ id: 'c', route: '/docs/api' }],
      },
      { id: 'x', route: '/docs/apix' },
    ]);
    expect(resolveActive('/docs/api', items)).toEqual({
      activeModuleId: 'm',
      activeMenuId: 'c',
    });
  });

  it('前缀匹配遵守路径边界且取最长前缀', () => {
    const items = normalizeNavigationItems([
      {
        id: 'm',
        type: 'module',
        route: '/docs',
        children: [{ id: 'c', route: '/docs/api' }],
      },
      { id: 'x', route: '/docs/apix' },
    ]);
    expect(resolveActive('/docs/api/users', items)).toEqual({
      activeModuleId: 'm',
      activeMenuId: 'c',
    });
    // /docs/apix 不应命中 /docs/api（边界不是 / ? #）
    expect(resolveActive('/docs/apix', items)).toEqual({
      activeModuleId: 'x',
      activeMenuId: 'x',
    });
  });

  it('嵌套项返回顶层祖先作为 activeModuleId', () => {
    const items = normalizeNavigationItems(TREE);
    expect(resolveActive('/system/users/detail', items)).toEqual({
      activeModuleId: 'system',
      activeMenuId: 'user-detail',
    });
  });

  it('无匹配 / 空路径返回 null，不抛错', () => {
    const items = normalizeNavigationItems(TREE);
    expect(resolveActive('/nowhere', items)).toEqual({
      activeModuleId: null,
      activeMenuId: null,
    });
    expect(resolveActive(undefined, items)).toEqual({
      activeModuleId: null,
      activeMenuId: null,
    });
    expect(resolveActive('', items)).toEqual({
      activeModuleId: null,
      activeMenuId: null,
    });
  });
});

describe('展开集合', () => {
  const items = normalizeNavigationItems(TREE);

  it('collectAncestors 返回浅到深的祖先（不含自身）', () => {
    expect(collectAncestors(items, 'user-detail')).toEqual(['system', 'users']);
    expect(collectAncestors(items, 'home')).toEqual([]);
    expect(collectAncestors(items, 'missing')).toEqual([]);
  });

  it('buildDefaultExpanded 支持 none / first-level / all / active-path', () => {
    expect(buildDefaultExpanded('none', '/system/users', items)).toEqual([]);
    expect(buildDefaultExpanded('first-level', '/system/users', items)).toEqual([
      'system',
    ]);
    expect(buildDefaultExpanded('all', undefined, items).sort()).toEqual([
      'system',
      'users',
    ]);
    expect(
      buildDefaultExpanded('active-path', '/system/users/detail', items),
    ).toEqual(['system', 'users']);
    expect(buildDefaultExpanded('active-path', '/nowhere', items)).toEqual([]);
  });
});

describe('navigationReducer', () => {
  const initial = createInitialNavigationState('expanded', ['a']);

  it('toggleNode 展开 / 收起，exclusiveIds 先移除同层节点', () => {
    const opened = navigationReducer(initial, {
      type: 'toggleNode',
      id: 'b',
      exclusiveIds: ['a'],
    });
    expect(opened.expandedNodeIds).toEqual(['b']);

    const closed = navigationReducer(opened, { type: 'toggleNode', id: 'b' });
    expect(closed.expandedNodeIds).toEqual([]);

    const expanded = navigationReducer(closed, {
      type: 'expandNodes',
      ids: ['a', 'b', 'a'],
    });
    expect(expanded.expandedNodeIds).toEqual(['a', 'b']);
  });

  it('触发项高亮与 overlay 独立更新，closeOverlay 同时清空 module', () => {
    const highlighted = navigationReducer(initial, {
      type: 'highlightModule',
      id: 'm1',
    });
    expect(highlighted.highlightedModuleId).toBe('m1');

    const opened = navigationReducer(highlighted, {
      type: 'openOverlay',
      overlay: 'secondary',
      moduleId: 'm1',
    });
    expect(opened.overlayState).toBe('secondary');
    expect(opened.overlayModuleId).toBe('m1');

    const closed = navigationReducer(opened, { type: 'closeOverlay' });
    expect(closed.overlayState).toBe('closed');
    expect(closed.overlayModuleId).toBeNull();
    expect(closed.highlightedModuleId).toBe('m1');
  });
});

describe('布局状态持久化', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });
  afterEach(() => {
    vi.restoreAllMocks();
    window.localStorage.clear();
  });

  it('读写指定 persistKey，默认 key 为 default', () => {
    expect(navigationStorageKey()).toBe('pactor.navigation:default');
    expect(navigationStorageKey('admin')).toBe('pactor.navigation:admin');

    writePersistedDisplayState('collapsed', 'admin');
    expect(window.localStorage.getItem('pactor.navigation:admin')).toBe(
      'collapsed',
    );
    expect(readPersistedDisplayState('admin')).toBe('collapsed');
    expect(readPersistedDisplayState()).toBeNull();
    expect(readPersistedDisplayState('missing')).toBeNull();
  });

  it('非法值返回 null', () => {
    window.localStorage.setItem('pactor.navigation:default', 'docked');
    expect(readPersistedDisplayState()).toBeNull();
  });

  it('存储异常时静默降级（读取 null，写入不抛错）', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });

    expect(readPersistedDisplayState()).toBeNull();
    expect(() => writePersistedDisplayState('expanded')).not.toThrow();
  });
});
