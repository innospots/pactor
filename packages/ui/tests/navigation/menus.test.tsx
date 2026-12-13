// @vitest-environment jsdom
import '../components/setup.js';

/**
 * 菜单渲染器测试（task 4.6）：tree / accordion / group / rail 共享展开状态、
 * single-sibling、split 父节点、空分组隐藏、禁用项、仅图标可访问名称。
 */
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { NavigationProvider, useNavigation } from '../../src/ui/navigation/provider.js';
import { NavigationAccordionMenu } from '../../src/ui/navigation/menus/accordion.js';
import { NavigationGroup } from '../../src/ui/navigation/menus/group.js';
import { NavigationRailMenu } from '../../src/ui/navigation/menus/rail-menu.js';
import { NavigationTreeMenu } from '../../src/ui/navigation/menus/tree.js';
import type {
  NavigationConfig,
  NavigationItem,
  NavigationStructure,
} from '../../src/ui/navigation/types.js';

afterEach(cleanup);

const TREE_ITEMS: NavigationItem[] = [
  {
    id: 'm1',
    type: 'module',
    label: '模块一',
    icon: 'home',
    children: [{ id: 'c1', label: '子一', route: '/a/b' }],
  },
  {
    id: 'm2',
    type: 'module',
    label: '模块二',
    icon: 'settings',
    children: [{ id: 'c2', label: '子二', route: '/c/d' }],
  },
  { id: 'm3', type: 'module', label: '模块三', icon: 'user', route: '/m3' },
];

function TreeHarness() {
  const nav = useNavigation();
  return <NavigationTreeMenu items={nav.items} />;
}

function AccordionHarness() {
  const nav = useNavigation();
  return <NavigationAccordionMenu items={nav.items} />;
}

function GroupHarness() {
  const nav = useNavigation();
  return (
    <div>
      {nav.items.map((item) => (
        <NavigationGroup key={item.id} item={item}>
          <NavigationTreeMenu items={item.children ?? []} depth={1} />
        </NavigationGroup>
      ))}
    </div>
  );
}

function RailHarness() {
  const nav = useNavigation();
  return <NavigationRailMenu items={nav.items} />;
}

function StructureSwitcher() {
  const [structure, setStructure] = useState<NavigationStructure>('tree');
  const nav = useNavigation();
  return (
    <div>
      <button type="button" onClick={() => setStructure('accordion')}>
        to-accordion
      </button>
      <button type="button" onClick={() => setStructure('tree')}>
        to-tree
      </button>
      {structure === 'tree' ? (
        <NavigationTreeMenu items={nav.items} />
      ) : (
        <NavigationAccordionMenu items={nav.items} />
      )}
    </div>
  );
}

function renderMenu(options: {
  items?: NavigationItem[];
  navigation?: NavigationConfig;
  activePath?: string;
  onNavigate?: (payload: { item: NavigationItem; route: string }) => void;
  structure?: 'tree' | 'accordion' | 'group' | 'rail' | 'switch';
}) {
  const {
    items = TREE_ITEMS,
    navigation,
    activePath,
    onNavigate,
    structure = 'tree',
  } = options;
  const Harness =
    structure === 'tree'
      ? TreeHarness
      : structure === 'accordion'
        ? AccordionHarness
        : structure === 'group'
          ? GroupHarness
          : structure === 'rail'
            ? RailHarness
            : StructureSwitcher;

  return render(
    <NavigationProvider
      items={items}
      navigation={navigation}
      activePath={activePath}
      onNavigate={onNavigate}
      renderIcon={(name) => <svg data-icon={name} />}
    >
      <Harness />
    </NavigationProvider>,
  );
}

describe('Tree 结构', () => {
  it('递归渲染，点击父节点展开 / 收起，箭头形态与 data 属性来自配置', () => {
    const { container } = renderMenu({
      navigation: {
        expanded: {
          presentation: {
            tree: { style: 'line', indent: 20, expandIcon: 'triangle' },
          },
        },
      },
    });

    const tree = container.querySelector('[data-slot=navigation-tree]');
    expect(tree?.getAttribute('data-tree-style')).toBe('line');
    expect(tree?.getAttribute('data-indent')).toBe('20');
    expect(
      container.querySelector('[data-expand-icon=triangle]'),
    ).not.toBeNull();

    const parent = screen.getByRole('button', { name: '模块一' });
    expect(parent.getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByText('子一')).toBeNull();

    fireEvent.click(parent);
    expect(parent.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByText('子一')).toBeTruthy();

    fireEvent.click(parent);
    expect(screen.queryByText('子一')).toBeNull();
  });

  it('expandIconSide=left 时展开指示位于名称左侧', () => {
    const { container } = renderMenu({
      navigation: {
        expanded: { presentation: { tree: { expandIconSide: 'left' } } },
      },
    });
    const item = container.querySelector('[data-slot=navigation-item]')!;
    // 首个子元素为展开指示（默认 right 时位于行尾，已有用例覆盖）
    expect(item.firstElementChild?.hasAttribute('data-expand-icon')).toBe(true);
  });

  it('appearance.labelLines=2 时名称双行截断', () => {
    const { container } = renderMenu({
      navigation: { appearance: { labelLines: 2 } },
    });
    const label = container.querySelector('[data-slot=navigation-item-label]')!;
    expect(label.className).toContain('line-clamp-2');
    expect(label.className).not.toContain('truncate');
  });

  it('single-sibling：展开同层另一个模块时收起当前模块', () => {
    renderMenu({
      navigation: {
        expanded: {
          presentation: { tree: { expandMode: 'single-sibling' } },
        },
      },
    });

    fireEvent.click(screen.getByRole('button', { name: '模块一' }));
    expect(screen.getByText('子一')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: '模块二' }));
    expect(screen.getByText('子二')).toBeTruthy();
    expect(screen.queryByText('子一')).toBeNull();
  });

  it('split：文字跳转 defaultRoute，箭头仅切换展开且不导航', () => {
    const onNavigate = vi.fn();
    const items: NavigationItem[] = [
      {
        id: 'p',
        type: 'module',
        label: '父级',
        defaultRoute: '/p',
        children: [{ id: 'p1', label: '子级', route: '/p/1' }],
      },
    ];
    renderMenu({
      items,
      onNavigate,
      navigation: {
        expanded: { presentation: { tree: { parentAction: 'split' } } },
      },
    });

    fireEvent.click(screen.getByText('父级'));
    expect(onNavigate).toHaveBeenCalledWith(
      expect.objectContaining({ route: '/p' }),
    );
    expect(screen.queryByText('子级')).toBeNull();

    fireEvent.click(screen.getByLabelText('Expand navigation'));
    expect(screen.getByText('子级')).toBeTruthy();
    expect(onNavigate).toHaveBeenCalledTimes(1);
  });

  it('disabled 项不触发导航，并暴露 aria-disabled', () => {
    const onNavigate = vi.fn();
    renderMenu({
      items: [{ id: 'd', label: '禁用', route: '/d', disabled: true }],
      onNavigate,
    });

    const row = screen.getByText('禁用');
    expect(row.closest('[data-slot=navigation-item]')?.getAttribute('aria-disabled')).toBe(
      'true',
    );
    fireEvent.click(row);
    expect(onNavigate).not.toHaveBeenCalled();
  });
});

describe('三种结构共享展开状态', () => {
  it('tree 展开后切换为 accordion，同一模块仍保持展开', () => {
    const { container } = renderMenu({ structure: 'switch' });

    fireEvent.click(screen.getByRole('button', { name: '模块一' }));
    expect(screen.getByText('子一')).toBeTruthy();

    fireEvent.click(screen.getByText('to-accordion'));
    const accordion = container.querySelector(
      '[data-slot=navigation-accordion]',
    );
    expect(accordion?.getAttribute('data-mode')).toBe('multiple');
    const section = container.querySelector(
      '[data-slot=navigation-accordion-section]',
    );
    expect(section?.getAttribute('data-expanded')).toBe('true');
    expect(screen.getByText('子一')).toBeTruthy();

    fireEvent.click(screen.getByText('to-tree'));
    expect(screen.getByText('子一')).toBeTruthy();
  });
});

describe('Accordion 结构', () => {
  it('active 模块初始展开（single 模式）', () => {
    const { container } = renderMenu({
      structure: 'accordion',
      activePath: '/a/b',
      navigation: {
        expanded: {
          presentation: { type: 'accordion', accordion: { mode: 'single' } },
          defaultExpanded: 'none',
        },
      },
    });

    const accordion = container.querySelector(
      '[data-slot=navigation-accordion]',
    );
    expect(accordion?.getAttribute('data-mode')).toBe('single');
    expect(screen.getByText('子一')).toBeTruthy();

    const sections = container.querySelectorAll(
      '[data-slot=navigation-accordion-section]',
    );
    expect(sections[0]?.getAttribute('data-expanded')).toBe('true');
    expect(sections[1]?.getAttribute('data-expanded')).toBe('false');
  });
});

describe('Group 结构', () => {
  it('空分组整体隐藏；标题不可导航', () => {
    renderMenu({
      structure: 'group',
      items: [
        { id: 'g0', type: 'group', label: '空组' },
        {
          id: 'g1',
          type: 'group',
          label: '分组',
          children: [{ id: 'x', label: '分组项', route: '/x' }],
        },
      ],
    });

    expect(screen.queryByText('空组')).toBeNull();
    const title = screen.getByText('分组');
    expect(title.tagName).toBe('DIV');
    expect(screen.getByText('分组项').closest('a')?.getAttribute('href')).toBe(
      '/x',
    );
  });

  it('group.collapsible 时标题按钮可折叠内容', () => {
    renderMenu({
      structure: 'group',
      navigation: {
        expanded: { presentation: { group: { collapsible: true } } },
      },
      items: [
        {
          id: 'g1',
          type: 'group',
          label: '可折叠组',
          children: [{ id: 'x', label: '组内容', route: '/x' }],
        },
      ],
    });

    const button = screen.getByRole('button', { name: '可折叠组' });
    expect(button.getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByText('组内容')).toBeNull();

    fireEvent.click(button);
    expect(button.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByText('组内容')).toBeTruthy();
  });
});

describe('选中样式 / 图标范围 / 菜单范围', () => {
  const NESTED_ITEMS: NavigationItem[] = [
    {
      id: 'p',
      type: 'module',
      label: '父级',
      icon: 'folder',
      children: [
        { id: 'c', label: '子级', icon: 'file', route: '/p/c' },
      ],
    },
  ];

  function renderActive(navigation: NavigationConfig) {
    return renderMenu({
      items: NESTED_ITEMS,
      activePath: '/p/c',
      navigation: {
        expanded: { defaultExpanded: 'all' },
        ...navigation,
      },
    });
  }

  function activeRow(container: HTMLElement): HTMLElement {
    return container.querySelector<HTMLElement>(
      '[data-slot=navigation-item][data-active]',
    )!;
  }

  it('默认 soft：选中项使用选中背景，不使用指示条', () => {
    const { container } = renderActive({});
    const row = activeRow(container);
    expect(row.className).toContain('bg-(--navigation-item-active-background)');
    expect(row.className).not.toContain('before:start-0');
  });

  it('solid：实色背景 + indicator 前景', () => {
    const { container } = renderActive({
      appearance: { activeStyle: 'solid' },
    });
    const row = activeRow(container);
    expect(row.className).toContain('bg-(--navigation-item-active-indicator)');
    expect(row.className).toContain(
      'text-(--navigation-item-active-indicator-foreground)',
    );
  });

  it('indicator：指示条默认在左侧，可切换到右侧', () => {
    const left = renderActive({ appearance: { activeStyle: 'indicator' } });
    expect(activeRow(left.container).className).toContain('before:start-0');
    cleanup();

    const right = renderActive({
      appearance: { activeStyle: 'indicator', indicatorSide: 'right' },
    });
    expect(activeRow(right.container).className).toContain('before:end-0');
  });

  it('iconScope：parent 仅父节点 / root 仅一级 / none 全部隐藏', () => {
    const parent = renderActive({ appearance: { iconScope: 'parent' } });
    expect(
      parent.container.querySelectorAll('[data-slot=navigation-icon]'),
    ).toHaveLength(1);
    cleanup();

    const root = renderActive({ appearance: { iconScope: 'root' } });
    expect(
      root.container.querySelectorAll('[data-slot=navigation-icon]'),
    ).toHaveLength(1);
    expect(
      screen.getByText('子级').closest('[data-slot=navigation-item]'),
    ).toBeTruthy();
    cleanup();

    const none = renderActive({ appearance: { iconScope: 'none' } });
    expect(
      none.container.querySelectorAll('[data-slot=navigation-icon]'),
    ).toHaveLength(0);
  });

  it('rail.menuScope：module 隐藏根级直达项，leaf 全部保留', () => {
    const items: NavigationItem[] = [
      ...NESTED_ITEMS,
      { id: 'direct', type: 'item', label: '直达', icon: 'link', route: '/d' },
    ];
    const module = renderMenu({
      structure: 'rail',
      items,
      navigation: { expanded: { collapsed: { menuScope: 'module' } } },
    });
    expect(screen.queryByRole('link', { name: '直达' })).toBeNull();
    expect(
      module.container
        .querySelector('[data-slot=navigation-rail-menu]')
        ?.getAttribute('data-menu-scope'),
    ).toBe('module');
    cleanup();

    renderMenu({
      structure: 'rail',
      items,
      navigation: { expanded: { collapsed: { menuScope: 'leaf' } } },
    });
    expect(screen.getByRole('link', { name: '直达' })).toBeTruthy();
  });

  it('rail.item：图标 + 文案纵向排布', () => {
    const { container } = renderMenu({
      structure: 'rail',
      navigation: {
        rail: { item: { display: 'icon-label', direction: 'vertical' } },
      },
    });
    const menu = container.querySelector('[data-slot=navigation-rail-menu]');
    expect(menu?.getAttribute('data-display')).toBe('icon-label');
    expect(menu?.getAttribute('data-direction')).toBe('vertical');
    expect(screen.getByText('模块一')).toBeTruthy();
  });

  it('竖排标签不截断：单行缩放结构（transform: scale 适配可用宽度）', () => {
    renderMenu({
      structure: 'rail',
      navigation: {
        rail: { item: { display: 'icon-label', direction: 'vertical' } },
      },
    });
    const label = document.querySelector<HTMLElement>(
      '[data-slot="navigation-item-label"]',
    )!;
    expect(label.className).not.toContain('truncate');
    const text = label.querySelector<HTMLElement>(
      '[data-slot="navigation-item-label-text"]',
    )!;
    expect(text.className).toContain('whitespace-nowrap');
    // jsdom 无布局（可用宽度为 0）：不缩放，保留完整文案
    expect(text.style.transform).toBe('');
    expect(text.textContent).toBe('模块一');
  });
});

describe('Rail 一级菜单', () => {
  it('只渲染一级模块图标，aria-label 暴露完整名称，Tooltip 显示 label', async () => {
    const { container } = renderMenu({
      structure: 'rail',
      navigation: { layout: 'rail' },
    });

    expect(container.querySelector('[data-slot=navigation-rail-menu]')).not.toBeNull();
    expect(container.querySelector('[data-slot=navigation-tree]')).toBeNull();
    expect(screen.queryByText('子一')).toBeNull();

    const parent = screen.getByRole('button', { name: '模块一' });
    expect(parent.getAttribute('aria-label')).toBe('模块一');
    expect(screen.queryByText('模块一')).toBeNull();

    const user = userEvent.setup();
    await user.hover(parent);
    expect(await screen.findByText('模块一')).toBeTruthy();
  });

  it('点击父模块打开二级浮层，再次点击同一项关闭', () => {
    render(
      <NavigationProvider
        items={TREE_ITEMS}
        navigation={{ layout: 'rail' }}
        renderIcon={(name) => <svg data-icon={name} />}
      >
        <NavigationRailMenu items={TREE_ITEMS} />
        <OverlayProbe />
      </NavigationProvider>,
    );

    const parent = screen.getByRole('button', { name: '模块一' });
    expect(screen.getByTestId('overlay').textContent).toBe('closed:');

    fireEvent.click(parent);
    expect(screen.getByTestId('overlay').textContent).toBe('secondary:m1');

    fireEvent.click(parent);
    expect(screen.getByTestId('overlay').textContent).toBe('closed:');
  });
});

function OverlayProbe() {
  const nav = useNavigation();
  return (
    <span data-testid="overlay">
      {nav.overlayState}:{nav.overlayModuleId ?? ''}
    </span>
  );
}

describe('菜单项角标', () => {
  const BADGE_ITEMS: NavigationItem[] = [
    { id: 'm1', label: '模块一', icon: 'home', route: '/a', badge: 3 },
  ];

  it('横排列：数字角标内联在行尾', () => {
    renderMenu({ items: BADGE_ITEMS });
    const badge = document.querySelector<HTMLElement>(
      '[data-slot="navigation-badge"]',
    )!;
    expect(badge.textContent).toBe('3');
    expect(badge.className).toContain('ms-auto');
    expect(badge.className).not.toContain('absolute');
  });

  it('图文上下排列（收起 / Rail 竖排）：数字角标吸附在菜单项右上角', () => {
    renderMenu({
      items: BADGE_ITEMS,
      structure: 'rail',
      navigation: {
        rail: { item: { display: 'icon-label', direction: 'vertical' } },
      },
    });
    const badge = document.querySelector<HTMLElement>(
      '[data-slot="navigation-badge"]',
    )!;
    expect(badge.textContent).toBe('3');
    expect(badge.className).toContain('absolute');
    expect(badge.className).toContain('end-1');
    expect(badge.className).toContain('top-1');
    // 名称仍在可访问树中（角标 aria-hidden，语义走 sr-only 描述）
    expect(screen.getByRole('link', { name: /模块一/ })).toBeTruthy();
    expect(
      document.querySelector('[data-slot="navigation-badge-description"]')
        ?.textContent,
    ).toBe('3 pending');
  });

  it('仅图标：角标退化为右上角状态点', () => {
    renderMenu({ items: BADGE_ITEMS, structure: 'rail' });
    expect(document.querySelector('[data-slot="navigation-badge"]')).toBeNull();
    expect(
      document.querySelector('[data-slot="navigation-badge-dot"]'),
    ).not.toBeNull();
  });
});
