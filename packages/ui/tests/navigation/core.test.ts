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

  it('缺省配置落到 Expanded / tree / middle / click / expand-secondary / card', () => {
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
    expect(normalized.interaction.trigger).toBe('click');
    expect(normalized.interaction.openDelay).toBe(150);
    expect(warn).toHaveBeenCalledTimes(1);
    const message = String(warn.mock.calls[0]?.[0]);
    expect(message).toContain('layout');
    expect(message).toContain('openDelay');
  });

  it('size 字段：合法值保留，缺省 undefined，非法回退 md 并告警', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const normalized = normalizeNavigationConfig({
      expanded: { size: 'lg', collapsed: { size: 'xs' } },
      rail: { size: 'md' },
      primaryPanel: { size: 'sm' },
      secondaryPanel: { size: 'xl' },
    });

    expect(normalized.expanded.size).toBe('lg');
    expect(normalized.expanded.collapsed.size).toBe('xs');
    expect(normalized.rail.size).toBe('md');
    expect(normalized.primaryPanel.size).toBe('sm');
    expect(normalized.secondaryPanel.size).toBe('xl');
    expect(warn).not.toHaveBeenCalled();

    const fallback = normalizeNavigationConfig({
      expanded: { size: 'huge' as never },
    });
    expect(fallback.expanded.size).toBe('md');
    expect(fallback.expanded.collapsed.size).toBeUndefined();
    expect(fallback.rail.size).toBeUndefined();
    expect(fallback.primaryPanel.size).toBeUndefined();
    expect(fallback.secondaryPanel.size).toBeUndefined();
    expect(String(warn.mock.calls[0]?.[0])).toContain('expanded.size');
  });

  it('collapse 扩展字段 / expandIconSide / secondaryPanel.presentation / labelLines 归一化', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const normalized = normalizeNavigationConfig({
      expanded: {
        presentation: { tree: { expandIconSide: 'left' } },
        collapse: {
          enabled: false,
          defaultState: 'collapsed',
          target: 'hidden',
          control: { position: 'external' },
        },
        collapsed: { item: { display: 'label', tooltip: 'never' } },
        hidden: { restoreControl: 'external' },
      },
      secondaryPanel: { presentation: 'list' },
      appearance: { labelLines: 2 },
    });

    expect(normalized.expanded.presentation.tree.expandIconSide).toBe('left');
    expect(normalized.expanded.collapse.enabled).toBe(false);
    expect(normalized.expanded.collapse.defaultState).toBe('collapsed');
    expect(normalized.expanded.collapse.target).toBe('hidden');
    expect(normalized.expanded.collapse.control.position).toBe('external');
    expect(normalized.expanded.collapsed.item.display).toBe('label');
    expect(normalized.expanded.collapsed.item.tooltip).toBe('never');
    expect(normalized.expanded.hidden.restoreControl).toBe('external');
    expect(normalized.secondaryPanel.presentation).toBe('list');
    expect(normalized.appearance.labelLines).toBe(2);
    expect(warn).not.toHaveBeenCalled();
  });

  it('新字段非法值回退默认并合并告警', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const normalized = normalizeNavigationConfig({
      expanded: {
        presentation: { tree: { expandIconSide: 'top' as never } },
        collapse: { target: 'gone' as never },
        collapsed: { item: { tooltip: 'always' as never } },
      },
      secondaryPanel: { presentation: 'grid' as never },
      appearance: { labelLines: 3 as never },
    });

    expect(normalized.expanded.presentation.tree.expandIconSide).toBe('right');
    expect(normalized.expanded.collapse.target).toBe('collapsed');
    expect(normalized.expanded.collapsed.item.tooltip).toBe('auto');
    expect(normalized.secondaryPanel.presentation).toBe('tree');
    expect(normalized.appearance.labelLines).toBe(1);
    expect(warn).toHaveBeenCalledTimes(1);
    const message = String(warn.mock.calls[0]?.[0]);
    expect(message).toContain('expandIconSide');
    expect(message).toContain('target');
    expect(message).toContain('labelLines');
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

  it('permissions 过滤未授权项（含子孙），数组为任一满足；未传则不过滤', () => {
    const source: NavigationItem[] = [
      { id: 'a', label: 'A', route: '/a', permission: 'perm.a' },
      {
        id: 'b',
        label: 'B',
        permission: ['perm.b1', 'perm.b2'],
        children: [
          { id: 'b1', label: 'B1', route: '/b/1' },
          { id: 'b2', label: 'B2', route: '/b/2', permission: 'perm.b2' },
        ],
      },
      { id: 'c', label: 'C', route: '/c' },
    ];
    const granted = new Set(['perm.b1']);
    const filtered = normalizeNavigationItems(source, granted);
    expect(ids(filtered)).toEqual(['b', 'c']);
    // 子孙独立判断：未授权的 b2 被过滤
    expect(filtered[0]?.children?.map((child) => child.id)).toEqual(['b1']);

    expect(ids(normalizeNavigationItems(source))).toEqual(['a', 'b', 'c']);
  });

  it('祖先链 id 重复视为循环引用，截断该分支并告警', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const items = normalizeNavigationItems([
      {
        id: 'x',
        label: 'X',
        children: [
          {
            id: 'y',
            label: 'Y',
            children: [{ id: 'x', label: 'X2', route: '/x' }],
          },
        ],
      },
    ]);
    const y = items[0]?.children?.[0];
    expect(y?.children ?? []).toHaveLength(0);
    expect(String(warn.mock.calls[0]?.[0])).toContain('循环引用');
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

describe('外观与 Dock 归一化', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('缺省 background=surface / itemRadius=md / dock lg 阴影圆角 / reserve=true', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const normalized = normalizeNavigationConfig(undefined);

    expect(normalized.appearance.background).toBe('surface');
    expect(normalized.appearance.itemRadius).toBe('md');
    expect(normalized.appearance.iconSize).toBeUndefined();
    expect(normalized.appearance.fontSize).toBeUndefined();
    expect(normalized.rail.dock.radius).toBe('lg');
    expect(normalized.rail.dock.shadow).toBe('lg');
    expect(normalized.rail.dock.reserve).toBe(true);
    expect(warn).not.toHaveBeenCalled();
  });

  it('合法覆盖生效，非法值回退默认并告警', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const normalized = normalizeNavigationConfig({
      rail: { dock: { radius: 'full', shadow: 'none', reserve: false } },
      appearance: {
        background: 'glass',
        itemRadius: 'full',
        iconSize: 'lg',
        fontSize: 'sm',
      },
    });

    expect(normalized.rail.dock.radius).toBe('full');
    expect(normalized.rail.dock.shadow).toBe('none');
    expect(normalized.rail.dock.reserve).toBe(false);
    expect(normalized.appearance.background).toBe('glass');
    expect(normalized.appearance.itemRadius).toBe('full');
    expect(normalized.appearance.iconSize).toBe('lg');
    expect(normalized.appearance.fontSize).toBe('sm');

    const invalid = normalizeNavigationConfig({
      rail: { dock: { radius: 'huge' as never, shadow: 'deep' as never } },
      appearance: {
        background: 'neon' as never,
        iconSize: 'huge' as never,
        fontSize: 'tiny' as never,
      },
    });
    expect(invalid.rail.dock.radius).toBe('lg');
    expect(invalid.rail.dock.shadow).toBe('lg');
    expect(invalid.appearance.background).toBe('surface');
    expect(invalid.appearance.iconSize).toBe('md');
    expect(invalid.appearance.fontSize).toBe('md');
    expect(warn).toHaveBeenCalledTimes(1);
  });
});

describe('regions / pageNavigation 归一化', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('缺省 regions 为空、pageNavigation 关闭', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const normalized = normalizeNavigationConfig(undefined);

    expect(normalized.regions).toEqual({});
    expect(normalized.pageNavigation).toEqual({
      position: 'none',
      presentation: 'tree',
      collapsible: false,
    });
    expect(warn).not.toHaveBeenCalled();
  });

  it('区域节点：ref / layout 嵌套 / divider 保留，非法节点丢弃并告警', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const normalized = normalizeNavigationConfig({
      regions: {
        footer: {
          expanded: [
            {
              layout: 'row',
              items: [
                { ref: 'profile', display: 'full', flex: 1 },
                { ref: 'settings', display: 'icon' },
              ],
            },
            { divider: true },
            { ref: 'collapse', display: 'icon' },
          ],
          collapsed: [{ ref: 'profile', display: 'avatar' }],
        },
      },
    });

    const expanded = normalized.regions.footer?.expanded;
    expect(expanded).toHaveLength(3);
    expect(expanded?.[0]).toEqual({
      layout: 'row',
      items: [
        { ref: 'profile', display: 'full', flex: 1 },
        { ref: 'settings', display: 'icon' },
      ],
    });
    expect(expanded?.[1]).toEqual({ divider: true });
    expect(expanded?.[2]).toEqual({ ref: 'collapse', display: 'icon' });
    expect(normalized.regions.footer?.collapsed).toEqual([
      { ref: 'profile', display: 'avatar' },
    ]);

    const invalid = normalizeNavigationConfig({
      regions: {
        header: {
          expanded: [
            { ref: 42 } as never,
            'oops' as never,
            { layout: 'grid', items: [] } as never,
            { ref: 'ok', display: 'wide' as never },
          ],
        },
      },
    });
    expect(invalid.regions.header?.expanded).toEqual([
      { ref: 'ok', display: 'icon' },
    ]);
    expect(warn).toHaveBeenCalled();
  });

  it('空 layout 节点丢弃；区域整体非法时忽略', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const normalized = normalizeNavigationConfig({
      regions: {
        header: 'nope' as never,
        footer: { expanded: [{ layout: 'row', items: [] }] },
      },
    });

    expect(normalized.regions.header).toBeUndefined();
    // expanded: [] 为显式空列表（该状态不渲染区域，也不回退）
    expect(normalized.regions.footer).toEqual({ expanded: [] });
    expect(warn).toHaveBeenCalled();
  });

  it('pageNavigation 覆盖与非法回退', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const normalized = normalizeNavigationConfig({
      pageNavigation: {
        position: 'sidebar',
        presentation: 'accordion',
        size: 'lg',
        collapsible: true,
      },
    });

    expect(normalized.pageNavigation.position).toBe('sidebar');
    expect(normalized.pageNavigation.presentation).toBe('accordion');
    expect(normalized.pageNavigation.size).toBe('lg');
    expect(normalized.pageNavigation.collapsible).toBe(true);

    const invalid = normalizeNavigationConfig({
      pageNavigation: { position: 'left' as never, presentation: 'grid' as never },
    });
    expect(invalid.pageNavigation.position).toBe('none');
    expect(invalid.pageNavigation.presentation).toBe('tree');
    expect(warn).toHaveBeenCalledTimes(1);
  });
});

describe('固定功能菜单状态', () => {
  it('openActionMenu 关闭业务浮层与高亮；openOverlay 关闭功能菜单', () => {
    let state = createInitialNavigationState('expanded');
    state = navigationReducer(state, {
      type: 'openOverlay',
      overlay: 'secondary',
      moduleId: 'm1',
    });
    state = navigationReducer(state, { type: 'highlightModule', id: 'm1' });
    expect(state.overlayState).toBe('secondary');

    state = navigationReducer(state, { type: 'openActionMenu', id: 'settings' });
    expect(state.openActionMenuId).toBe('settings');
    expect(state.overlayState).toBe('closed');
    expect(state.overlayModuleId).toBeNull();
    expect(state.highlightedModuleId).toBeNull();

    state = navigationReducer(state, {
      type: 'openOverlay',
      overlay: 'primary',
      moduleId: 'm2',
    });
    expect(state.overlayState).toBe('primary');
    expect(state.openActionMenuId).toBeNull();
  });

  it('closeActionMenu 幂等；重复打开同一菜单不产生新状态', () => {
    let state = createInitialNavigationState('expanded');
    state = navigationReducer(state, { type: 'openActionMenu', id: 'help' });
    const opened = navigationReducer(state, { type: 'openActionMenu', id: 'help' });
    expect(opened).toBe(state);

    state = navigationReducer(opened, { type: 'closeActionMenu' });
    expect(state.openActionMenuId).toBeNull();
    const closed = navigationReducer(state, { type: 'closeActionMenu' });
    expect(closed).toBe(state);
  });
});
