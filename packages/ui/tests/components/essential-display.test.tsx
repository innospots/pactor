// @vitest-environment jsdom
/**
 * 数据展示类组件契约（第五批）：
 * List / Tree / Descriptions / Timeline / Image / QRCode / Segmented 的
 * props 映射、受控/非受控、Form 集成（Segmented）与通用 props。
 */
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { createComponentRegistry } from '../../src/components/index.js';
import { Segmented } from '../../src/components/components/Segmented/index.js';
import {
  COMMON_PROPS_PROBE,
  expectCommonProps,
  expectEventState,
  renderDslWith,
  type RenderDslResult,
} from './helpers.js';
import type { CreateRuntimeContextOptions } from '@pactor-app/runtime';
import type { DslNode } from '@pactor-app/core';

const COMMON_PROPS = COMMON_PROPS_PROBE;

function renderDsl(node: DslNode, options: CreateRuntimeContextOptions = {}): RenderDslResult {
  return renderDslWith(createComponentRegistry(), node, options);
}

describe('List', () => {
  it('渲染 items：title / description / extra / 占位文本 avatar', () => {
    renderDsl({
      type: 'List',
      props: {
        items: [
          { key: '1', title: '张三', description: '前端工程师', avatar: '张', extra: '在线' },
          { key: '2', title: '李四', description: '产品经理' },
        ],
      },
    });

    expect(screen.getByText('张三')).toBeTruthy();
    expect(screen.getByText('前端工程师')).toBeTruthy();
    expect(screen.getByText('在线')).toBeTruthy();
    expect(screen.getByText('李四')).toBeTruthy();
    expect(screen.getByText('张').getAttribute('data-slot')).toBe('list-item-avatar');
  });

  it('空 items 渲染空态文案', () => {
    renderDsl({ type: 'List', props: { items: [] } });

    expect(screen.getByText('暂无数据')).toBeTruthy();
  });

  it('split 缺省 true 渲染分隔线；false 取消', () => {
    const { container, unmount } = renderDsl({
      type: 'List',
      props: { items: [{ title: 'a' }, { title: 'b' }] },
    });
    expect(container.querySelector('[data-slot=list]')!.className).toContain('divide-y');
    unmount();

    const { container: c2 } = renderDsl({
      type: 'List',
      props: { items: [{ title: 'a' }], split: false },
    });
    expect(c2.querySelector('[data-slot=list]')!.className).not.toContain('divide-y');
  });

  it('通用 props 作用于根节点', () => {
    const { container } = renderDsl({
      type: 'List',
      props: { items: [{ title: 'a' }], ...COMMON_PROPS },
    });
    expectCommonProps(container.querySelector('[data-slot=list]'));
  });
});

describe('CardList', () => {
  it('渲染卡片列表项：title / description / extra / 占位文本 avatar', () => {
    const { container } = renderDsl({
      type: 'CardList',
      props: {
        items: [
          { key: '1', title: '张三', description: '前端工程师', avatar: '张', extra: '在线' },
          { key: '2', title: '李四', description: '产品经理' },
        ],
      },
    });

    const cards = container.querySelectorAll('[data-slot=card-list-item]');
    expect(cards.length).toBe(2);
    // 卡片形态：边框 + 圆角 + 卡片底色
    expect(cards[0]!.className).toContain('border');
    expect(cards[0]!.className).toContain('rounded-lg');
    expect(cards[0]!.className).toContain('bg-card');
    expect(screen.getByText('张三')).toBeTruthy();
    expect(screen.getByText('前端工程师')).toBeTruthy();
    expect(screen.getByText('在线')).toBeTruthy();
    expect(screen.getByText('张').getAttribute('data-slot')).toBe('card-list-item-avatar');
  });

  it('extra 支持 DSL 节点', () => {
    const { container } = renderDsl({
      type: 'CardList',
      props: {
        items: [
          {
            title: '张三',
            extra: { type: 'Icon', props: { name: 'chevron-right' } },
          },
        ],
      },
    });

    const extra = container.querySelector('[data-slot=card-list-item-extra]');
    expect(extra).toBeTruthy();
    expect(extra!.querySelector('[data-slot=icon]')).toBeTruthy();
  });

  it('titleExtra 支持 DSL 节点，渲染在标题右侧', () => {
    const { container } = renderDsl({
      type: 'CardList',
      props: {
        items: [
          {
            title: '模型诊断',
            titleExtra: { type: 'Tag', props: { text: '智能任务', bordered: false } },
          },
        ],
      },
    });

    const title = container.querySelector('[data-slot=card-list-item-title]')!;
    const extra = container.querySelector('[data-slot=card-list-item-title-extra]');
    expect(extra).not.toBeNull();
    expect(extra!.textContent).toBe('智能任务');
    expect(
      title.compareDocumentPosition(extra!) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it('after 支持 DSL 节点，渲染在列表项之后', () => {
    const { container } = renderDsl({
      type: 'CardList',
      props: {
        items: [
          {
            key: 'a',
            title: '人工审核',
            after: { type: 'Text', props: { text: '通过 → 报告生成 / 拒绝 → 结束' } },
          },
          { key: 'b', title: '报告生成' },
        ],
      },
    });

    const cards = container.querySelectorAll('[data-slot=card-list-item]');
    const after = container.querySelector('[data-slot=card-list-item-after]');
    expect(cards.length).toBe(2);
    expect(after).not.toBeNull();
    expect(after!.textContent).toContain('通过 → 报告生成');
    expect(
      after!.compareDocumentPosition(cards[1]!) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it('卡片间距默认 12px，gap 可自定义', () => {
    const { container, unmount } = renderDsl({
      type: 'CardList',
      props: { items: [{ title: 'a' }, { title: 'b' }] },
    });
    expect((container.querySelector('[data-slot=card-list]') as HTMLElement).style.gap).toBe('12px');
    unmount();

    const { container: c2 } = renderDsl({
      type: 'CardList',
      props: { items: [{ title: 'a' }], gap: 24 },
    });
    expect((c2.querySelector('[data-slot=card-list]') as HTMLElement).style.gap).toBe('24px');
  });

  it('空 items 渲染空态文案', () => {
    renderDsl({ type: 'CardList', props: { items: [] } });
    expect(screen.getByText('暂无数据')).toBeTruthy();
  });

  it('columns 数字：横向 grid 排列，内联 gridTemplateColumns', () => {
    const { container } = renderDsl({
      type: 'CardList',
      props: { items: [{ title: 'a' }, { title: 'b' }], columns: 3 },
    });
    const list = container.querySelector('[data-slot=card-list]') as HTMLElement;
    expect(list.className).toContain('grid');
    expect(list.className).not.toContain('flex-col');
    expect(list.style.gridTemplateColumns).toBe('repeat(3, minmax(0, 1fr))');
  });

  it('columns 响应式对象：xs 为基础值，其余断点注入升序媒体类', () => {
    const { container } = renderDsl({
      type: 'CardList',
      props: {
        items: [{ title: 'a' }],
        columns: { xs: 1, sm: 2, lg: 4 },
      },
    });
    const list = container.querySelector('[data-slot=card-list]') as HTMLElement;
    expect(list.style.gridTemplateColumns).toBe('repeat(1, minmax(0, 1fr))');
    expect(list.className).toContain('pactor-card-list-sm-2');
    expect(list.className).toContain('pactor-card-list-lg-4');
    // 注入的 style 标签带对应媒体查询，且按断点升序排列（大断点覆盖小断点）
    const tags = Array.from(
      document.head.querySelectorAll('style[data-pactor-card-list-columns]'),
    );
    const sms = tags.findIndex((el) => el.getAttribute('data-pactor-card-list-columns') === 'sm');
    const lgs = tags.findIndex((el) => el.getAttribute('data-pactor-card-list-columns') === 'lg');
    expect(sms).toBeGreaterThanOrEqual(0);
    expect(lgs).toBeGreaterThan(sms);
    expect(tags[sms]!.textContent).toContain('@media (min-width: 576px)');
    expect(tags[lgs]!.textContent).toContain('repeat(4,minmax(0,1fr))');
  });

  it('columns 缺省 xs 时基础值为 1 列；grid 模式下 after 占满整行', () => {
    const { container } = renderDsl({
      type: 'CardList',
      props: {
        items: [{ title: 'a', after: '提示条' }],
        columns: { md: 3 },
      },
    });
    const list = container.querySelector('[data-slot=card-list]') as HTMLElement;
    expect(list.style.gridTemplateColumns).toBe('repeat(1, minmax(0, 1fr))');
    expect(list.className).toContain('pactor-card-list-md-3');
    const after = container.querySelector('[data-slot=card-list-item-after]') as HTMLElement;
    expect(after.style.gridColumn).toBe('1 / -1');
  });

  it('通用 props 作用于根节点', () => {
    const { container } = renderDsl({
      type: 'CardList',
      props: { items: [{ title: 'a' }], ...COMMON_PROPS },
    });
    expectCommonProps(container.querySelector('[data-slot=card-list]'));
  });

  it('selectable 单选：点击选中高亮并传出 key 数组，再点已选中项取消', async () => {
    const user = userEvent.setup();
    const { container, context } = renderDsl({
      type: 'CardList',
      props: {
        selectable: true,
        value: '${state.selected}',
        items: [
          { key: 'a', title: '方案 A' },
          { key: 'b', title: '方案 B' },
        ],
      },
      events: {
        onChange: { action: 'setState', params: { selected: '${event}' } },
      },
    });

    await user.click(screen.getByText('方案 A'));
    await expectEventState(context, 'selected', ['a']);
    const selectedRow = container.querySelector('[data-slot=card-list-item][data-selected]');
    expect(selectedRow?.textContent).toContain('方案 A');
    expect(selectedRow!.className).toContain('border-primary');

    // 单选语义：点另一项替换；再点已选中项取消
    await user.click(screen.getByText('方案 B'));
    await expectEventState(context, 'selected', ['b']);
    await user.click(screen.getByText('方案 B'));
    await expectEventState(context, 'selected', []);
  });

  it('selectable 多选（multiple）：toggle 累加选中', async () => {
    const user = userEvent.setup();
    const { context } = renderDsl({
      type: 'CardList',
      props: {
        selectable: true,
        multiple: true,
        value: '${state.selected}',
        items: [
          { key: 'a', title: '方案 A' },
          { key: 'b', title: '方案 B' },
        ],
      },
      events: {
        onChange: { action: 'setState', params: { selected: '${event}' } },
      },
    });

    await user.click(screen.getByText('方案 A'));
    await user.click(screen.getByText('方案 B'));
    await expectEventState(context, 'selected', ['a', 'b']);
  });

  it('项 className / style 叠加到列表项根节点', () => {
    const { container } = renderDsl({
      type: 'CardList',
      props: {
        items: [
          {
            key: 'a',
            title: '特殊样式项',
            className: 'special-item bg-amber-50',
            style: { borderWidth: 2 },
          },
        ],
      },
    });

    const row = container.querySelector('[data-slot=card-list-item]') as HTMLElement;
    expect(row.className).toContain('special-item');
    expect(row.className).toContain('bg-amber-50');
    expect(row.style.borderWidth).toBe('2px');
  });

  it('disabled 项不可点击 / 选中，并标记 aria-disabled', async () => {
    const user = userEvent.setup();
    const { container, context } = renderDsl({
      type: 'CardList',
      props: {
        selectable: true,
        value: '${state.selected}',
        items: [
          { key: 'a', title: '可用项' },
          { key: 'b', title: '禁用项', disabled: true },
        ],
      },
      events: {
        onChange: { action: 'setState', params: { selected: '${event}' } },
      },
    });

    const items = container.querySelectorAll('[data-slot=card-list-item]');
    const disabled = items[1] as HTMLElement;
    expect(disabled.getAttribute('data-disabled')).toBe('true');
    expect(disabled.getAttribute('aria-disabled')).toBe('true');
    expect(disabled.getAttribute('role')).toBe('button');
    expect(disabled.hasAttribute('tabindex')).toBe(false);
    expect(disabled.className).toContain('cursor-not-allowed');

    await user.click(screen.getByText('禁用项'));
    expect(context.state.get('selected')).toBeUndefined();
    expect(container.querySelector('[data-slot=card-list-item][data-selected]')).toBeNull();

    await user.click(screen.getByText('可用项'));
    await expectEventState(context, 'selected', ['a']);
  });

  it('项 content：description 下方渲染 DSL 节点', () => {
    const { container } = renderDsl({
      type: 'CardList',
      props: {
        items: [
          {
            key: '1',
            title: '月度运营报告',
            description: '已发布',
            content: { type: 'Badge', props: { text: '月报' } },
          },
        ],
      },
    });

    const slot = container.querySelector('[data-slot=card-list-item-content]');
    expect(slot).not.toBeNull();
    expect(slot!.textContent).toContain('月报');
    // content 位于 description 之后
    const desc = container.querySelector('[data-slot=card-list-item-description]')!;
    expect(desc.compareDocumentPosition(slot!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});

describe('Tree', () => {
  const treeData = [
    {
      key: 'parent',
      title: '父节点',
      children: [
        { key: 'child-1', title: '子节点一' },
        { key: 'child-2', title: '子节点二', disabled: true },
      ],
    },
    { key: 'leaf', title: '叶子节点' },
  ];

  it('键盘导航：roving tabindex + 方向键移动 + Enter 选中', async () => {
    const user = userEvent.setup();
    const { container, context } = renderDsl({
      type: 'Tree',
      props: { treeData, defaultExpandedKeys: ['parent'] },
      events: {
        onSelect: { action: 'setState', params: { selected: '${event}' } },
      },
    });

    const rowOf = (key: string) =>
      container.querySelector(
        `[data-key=${key}] [data-slot=tree-node-row]`,
      ) as HTMLElement;

    // roving tabindex：只有当前节点在 Tab 序列
    expect(rowOf('parent').tabIndex).toBe(0);
    expect(rowOf('child-1').tabIndex).toBe(-1);

    // Tab 进入树 → 焦点落在第一个节点
    await user.tab();
    expect(document.activeElement).toBe(rowOf('parent'));

    // ↓ 移动到子节点一，Enter 选中
    await user.keyboard('{ArrowDown}');
    expect(document.activeElement).toBe(rowOf('child-1'));
    await user.keyboard('{Enter}');
    await expectEventState(context, 'selected', ['child-1']);

    // ← 在子节点上回到父节点，再 ← 收起父节点
    await user.keyboard('{ArrowLeft}');
    expect(document.activeElement).toBe(rowOf('parent'));
    await user.keyboard('{ArrowLeft}');
    expect(screen.queryByText('子节点一')).toBeNull();

    // → 重新展开，再 → 进入第一个子级
    await user.keyboard('{ArrowRight}');
    expect(screen.getByText('子节点一')).toBeTruthy();
    await user.keyboard('{ArrowRight}');
    expect(document.activeElement).toBe(rowOf('child-1'));

    // End 到最后一个可见节点
    await user.keyboard('{End}');
    expect(document.activeElement).toBe(rowOf('leaf'));
  });

  it('节点 icon 渲染在标题前', () => {
    const { container } = renderDsl({
      type: 'Tree',
      props: {
        treeData: [{ key: 'f', title: 'README.md', icon: 'file-text' }],
      },
    });
    const row = container.querySelector('[data-key=f] [data-slot=tree-node-row]')!;
    const icon = row.querySelector('svg');
    expect(icon).toBeTruthy();
    // 图标在标题元素之前
    const title = row.querySelector('[data-slot=tree-node-title]')!;
    expect(
      icon!.compareDocumentPosition(title) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it('缺省收起子节点；点击 chevron 展开并触发 onExpand', async () => {
    const { context } = renderDsl({
      type: 'Tree',
      props: { treeData },
      events: {
        onExpand: { action: 'setState', params: { expanded: '${event}' } },
      },
    });

    expect(screen.queryByText('子节点一')).toBeNull();
    const switcher = document.querySelector('[data-slot=tree-node][data-key=parent] [data-slot=tree-switcher]')!;
    fireEvent.click(switcher);

    expect(screen.getByText('子节点一')).toBeTruthy();
    await expectEventState(context, 'expanded', ['parent']);
  });

  it('defaultExpandedKeys 初始展开；点击节点触发 onSelect 传出 keys', async () => {
    const { context } = renderDsl({
      type: 'Tree',
      props: { treeData, defaultExpandedKeys: ['parent'] },
      events: {
        onSelect: { action: 'setState', params: { selected: '${event}' } },
      },
    });

    expect(screen.getByText('子节点一')).toBeTruthy();
    fireEvent.click(screen.getByText('子节点一'));
    await expectEventState(context, 'selected', ['child-1']);
  });

  it('checkable：勾选后 onCheck 传出勾选 keys', async () => {
    const { container, context } = renderDsl({
      type: 'Tree',
      props: { treeData, checkable: true },
      events: {
        onCheck: { action: 'setState', params: { checked: '${event}' } },
      },
    });

    const node = container.querySelector('[data-slot=tree-node][data-key=leaf]')!;
    fireEvent.click(node.querySelector('[data-slot=checkbox]')!);
    await expectEventState(context, 'checked', ['leaf']);
  });

  it('受控 expandedKeys：内部点击不改变展开状态（仅触发事件）', () => {
    renderDsl({
      type: 'Tree',
      props: { treeData, expandedKeys: [] },
    });

    const switcher = document.querySelector('[data-slot=tree-node][data-key=parent] [data-slot=tree-switcher]')!;
    fireEvent.click(switcher);
    expect(screen.queryByText('子节点一')).toBeNull();
  });

  it('disabled 节点不可选中', () => {
    const { context } = renderDsl({
      type: 'Tree',
      props: { treeData, defaultExpandedKeys: ['parent'] },
      events: {
        onSelect: { action: 'setState', params: { selected: '${event}' } },
      },
    });

    fireEvent.click(screen.getByText('子节点二'));
    expect(screen.getByText('子节点二').closest('[aria-selected]')!.getAttribute('aria-selected')).toBe('false');
    expect(context.state.get('selected')).toBeUndefined();
  });
});

describe('Descriptions', () => {
  it('渲染 title 与 items，column 控制栅格列数', () => {
    const { container } = renderDsl({
      type: 'Descriptions',
      props: {
        title: '用户信息',
        column: 2,
        items: [
          { label: '姓名', value: '张三' },
          { label: '年龄', value: 28 },
          { label: '城市', value: '杭州' },
        ],
      },
    });

    expect(screen.getByText('用户信息')).toBeTruthy();
    expect(screen.getByText('姓名')).toBeTruthy();
    expect(screen.getByText('28')).toBeTruthy();
    const grid = container.querySelector('[data-slot=descriptions-grid]') as HTMLElement;
    expect(grid.style.gridTemplateColumns).toContain('repeat(2');
    expect(container.querySelectorAll('[data-slot=descriptions-item]')).toHaveLength(3);
  });

  it('bordered 渲染边框栅格（label 单元格带 muted 底）', () => {
    const { container } = renderDsl({
      type: 'Descriptions',
      props: {
        bordered: true,
        items: [{ label: '姓名', value: '张三' }],
      },
    });

    const grid = container.querySelector('[data-slot=descriptions-grid]')!;
    expect(grid.className).toContain('border');
    const label = container.querySelector('[data-slot=descriptions-item-label]')!;
    expect(label.className).toContain('bg-muted');
  });

  it('通用 props 作用于根节点', () => {
    const { container } = renderDsl({
      type: 'Descriptions',
      props: { items: [{ label: 'a', value: 'b' }], ...COMMON_PROPS },
    });
    expectCommonProps(container.querySelector('[data-slot=descriptions]'));
  });
});

describe('Timeline', () => {
  it('渲染 items：content / time；color 覆盖圆点颜色', () => {
    const { container } = renderDsl({
      type: 'Timeline',
      props: {
        items: [
          { content: '创建订单', time: '10:00' },
          { content: '支付成功', color: 'rgb(0, 128, 0)' },
        ],
      },
    });

    expect(screen.getByText('创建订单')).toBeTruthy();
    expect(screen.getByText('10:00')).toBeTruthy();
    const dots = container.querySelectorAll('[data-slot=timeline-dot]');
    expect(dots).toHaveLength(2);
    expect((dots[1].firstElementChild as HTMLElement).style.backgroundColor).toBe('rgb(0, 128, 0)');
  });

  it('pending: true 追加「进行中」节点；字符串为自定义文案', () => {
    const { unmount } = renderDsl({
      type: 'Timeline',
      props: { items: [{ content: '第一步' }], pending: true },
    });
    expect(screen.getByText('进行中')).toBeTruthy();
    unmount();

    renderDsl({
      type: 'Timeline',
      props: { items: [{ content: '第一步' }], pending: '等待发布' },
    });
    expect(screen.getByText('等待发布')).toBeTruthy();
  });

  it('icon 字段渲染白名单图标', () => {
    const { container } = renderDsl({
      type: 'Timeline',
      props: { items: [{ content: '完成', icon: 'check' }] },
    });

    expect(container.querySelector('[data-slot=timeline-dot] [data-slot=icon]')).not.toBeNull();
  });
});

describe('Image', () => {
  it('渲染图片；width / height 数字透传', () => {
    const { container } = renderDsl({
      type: 'Image',
      props: { src: 'https://example.com/a.png', alt: '示例', width: 120, height: 80, preview: false },
    });

    const img = container.querySelector('[data-slot=image]') as HTMLImageElement;
    expect(img.getAttribute('src')).toBe('https://example.com/a.png');
    expect(img.getAttribute('width')).toBe('120');
    expect(img.getAttribute('height')).toBe('80');
  });

  it('加载失败显示自定义 fallback', () => {
    const { container } = renderDsl({
      type: 'Image',
      props: { src: 'https://example.com/broken.png', fallback: '图片加载失败' },
    });

    fireEvent.error(container.querySelector('[data-slot=image]')!);
    expect(screen.getByText('图片加载失败')).toBeTruthy();
    expect(container.querySelector('[data-slot=image-fallback]')).not.toBeNull();
  });

  it('加载失败且未指定 fallback 时渲染默认占位块', () => {
    const { container } = renderDsl({
      type: 'Image',
      props: { src: 'https://example.com/broken.png' },
    });

    fireEvent.error(container.querySelector('[data-slot=image]')!);
    const fallback = container.querySelector('[data-slot=image-fallback]')!;
    expect(fallback.querySelector('[data-slot=icon]')).not.toBeNull();
  });

  it('无 src 直接渲染占位块', () => {
    const { container } = renderDsl({ type: 'Image' });

    expect(container.querySelector('[data-slot=image-fallback]')).not.toBeNull();
  });
});

describe('QRCode', () => {
  it('value 生成内联 svg', async () => {
    const { container } = renderDsl({
      type: 'QRCode',
      props: { value: 'https://example.com' },
    });

    await vi.waitFor(() => {
      expect(container.querySelector('[data-slot=qrcode-svg] svg')).not.toBeNull();
    });
    expect(container.querySelector('[data-slot=qrcode-placeholder]')).toBeNull();
  });

  it('value 为空时渲染占位块', () => {
    const { container } = renderDsl({ type: 'QRCode' });

    expect(container.querySelector('[data-slot=qrcode-placeholder]')).not.toBeNull();
  });

  it('size 控制渲染尺寸', async () => {
    const { container } = renderDsl({
      type: 'QRCode',
      props: { value: 'abc', size: 96 },
    });

    await vi.waitFor(() => {
      const box = container.querySelector('[data-slot=qrcode-svg]') as HTMLElement;
      expect(box).not.toBeNull();
      expect(box.style.width).toBe('96px');
      expect(box.style.height).toBe('96px');
    });
  });
});

describe('Segmented', () => {
  const options = [
    { label: '日', value: 'day' },
    { label: '周', value: 'week', icon: 'calendar' },
    { label: '月', value: 'month', disabled: true },
  ];

  it('点击选项 onChange 传出选中 value；选中项高亮', async () => {
    const { container, context } = renderDsl({
      type: 'Segmented',
      props: { options, value: 'day' },
      events: {
        onChange: { action: 'setState', params: { period: '${event}' } },
      },
    });

    const week = container.querySelector('[data-slot=segmented-item][data-value=week]')!;
    expect(week.querySelector('[data-slot=icon]')).not.toBeNull();
    fireEvent.click(week);
    await expectEventState(context, 'period', 'week');
  });

  it('disabled 选项点击不触发 onChange', () => {
    const { container, context } = renderDsl({
      type: 'Segmented',
      props: { options },
      events: {
        onChange: { action: 'setState', params: { period: '${event}' } },
      },
    });

    fireEvent.click(container.querySelector('[data-slot=segmented-item][data-value=month]')!);
    expect(context.state.get('period')).toBeUndefined();
  });

  it('非受控独立渲染：点击切换内部选中态', () => {
    const { container } = renderDsl({
      type: 'Segmented',
      props: { options },
    });

    const week = container.querySelector('[data-slot=segmented-item][data-value=week]')!;
    fireEvent.click(week);
    expect(week.getAttribute('aria-checked')).toBe('true');
  });

  it('Form 内声明 name 成为表单项，提交收集选中值', async () => {
    const { container, context } = renderDsl({
      type: 'Form',
      children: [
        { type: 'Segmented', props: { name: 'period', label: '周期', options } },
        { type: 'Button', props: { text: '提交', submit: true } },
      ],
    });

    expect(container.querySelector('[data-slot=form-item]')).not.toBeNull();
    fireEvent.click(container.querySelector('[data-slot=segmented-item][data-value=week]')!);
    fireEvent.click(screen.getByRole('button', { name: '提交' }));

    await vi.waitFor(() => {
      expect(context.state.get('form')).toEqual({ period: 'week' });
    });
  });

  it('通用 props 作用于根节点（独立渲染）', () => {
    const { container } = renderDsl({
      type: 'Segmented',
      props: { options, ...COMMON_PROPS },
    });
    expectCommonProps(container.querySelector('[data-slot=segmented]'));
  });

  it('键盘：方向键循环切换、跳过 disabled 选项并同步移动焦点', () => {
    const { container } = renderDsl({
      type: 'Segmented',
      props: { options },
    });
    const group = container.querySelector('[data-slot=segmented]')!;
    const item = (value: string) =>
      container.querySelector(`[data-slot=segmented-item][data-value=${value}]`)!;

    fireEvent.keyDown(group, { key: 'ArrowRight' });
    expect(item('week').getAttribute('aria-checked')).toBe('true');
    expect(document.activeElement).toBe(item('week'));

    // month 已禁用：继续右移应跳过并回绕到 day
    fireEvent.keyDown(group, { key: 'ArrowRight' });
    expect(item('day').getAttribute('aria-checked')).toBe('true');
    expect(document.activeElement).toBe(item('day'));

    // 左移反向回绕到 week（仍跳过 month）
    fireEvent.keyDown(group, { key: 'ArrowLeft' });
    expect(item('week').getAttribute('aria-checked')).toBe('true');

    fireEvent.keyDown(group, { key: 'Home' });
    expect(item('day').getAttribute('aria-checked')).toBe('true');
    fireEvent.keyDown(group, { key: 'End' });
    expect(item('week').getAttribute('aria-checked')).toBe('true');
  });

  it('roving tabindex：整组只保留一个 Tab 停靠点，随选中项移动', () => {
    const { container } = renderDsl({
      type: 'Segmented',
      props: { options },
    });
    const tabIndexes = () =>
      Array.from(container.querySelectorAll('[data-slot=segmented-item]')).map((el) =>
        el.getAttribute('tabindex'),
      );

    // 无选中项时停靠在首个可用选项
    expect(tabIndexes()).toEqual(['0', '-1', '-1']);

    fireEvent.click(container.querySelector('[data-slot=segmented-item][data-value=week]')!);
    expect(tabIndexes()).toEqual(['-1', '0', '-1']);
  });

  it('分组无障碍名：独立渲染回退 label，Form 内用 label 的 aria-labelledby', () => {
    const standalone = renderDsl({
      type: 'Segmented',
      props: { options, label: '周期' },
    });
    expect(
      standalone.container
        .querySelector('[data-slot=segmented]')!
        .getAttribute('aria-label'),
    ).toBe('周期');
    standalone.unmount();

    // 无 label 时不下发空名
    const unnamed = renderDsl({ type: 'Segmented', props: { options } });
    expect(
      unnamed.container
        .querySelector('[data-slot=segmented]')!
        .getAttribute('aria-label'),
    ).toBeNull();
    unnamed.unmount();

    const inForm = renderDsl({
      type: 'Form',
      children: [
        { type: 'Segmented', props: { name: 'period', label: '周期', options } },
      ],
    });
    const group = inForm.container.querySelector('[data-slot=segmented]')!;
    const labelEl = inForm.container.querySelector('label')!;
    expect(labelEl.id).toBeTruthy();
    expect(group.getAttribute('aria-labelledby')).toBe(labelEl.id);
    expect(group.getAttribute('aria-label')).toBeNull();
  });

  it('显式 aria-label 优先于回退的 label', () => {
    const { container } = renderDsl({
      type: 'Segmented',
      props: { options, label: '周期', 'aria-label': '时间粒度' },
    });
    expect(
      container.querySelector('[data-slot=segmented]')!.getAttribute('aria-label'),
    ).toBe('时间粒度');
  });

  it('Form 内把必填 / 校验语义下发到 radiogroup', async () => {
    const { container } = renderDsl({
      type: 'Form',
      children: [
        {
          type: 'Segmented',
          props: {
            name: 'period',
            label: '周期',
            options,
            rules: [{ required: true, message: '请选择周期' }],
          },
        },
        { type: 'Button', props: { text: '提交', submit: true } },
      ],
    });
    const group = container.querySelector('[data-slot=segmented]')!;

    expect(group.getAttribute('aria-required')).toBe('true');
    expect(group.getAttribute('aria-invalid')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: '提交' }));
    expect(await screen.findByText('请选择周期')).toBeTruthy();
    const errorEl = container.querySelector('[data-slot=form-error]')!;
    expect(group.getAttribute('aria-invalid')).toBe('true');
    expect(group.getAttribute('aria-describedby')).toBe(errorEl.id);

    // 选中后错误清除，aria 同步移除
    fireEvent.click(container.querySelector('[data-slot=segmented-item][data-value=week]')!);
    await vi.waitFor(() => {
      expect(screen.queryByText('请选择周期')).toBeNull();
    });
    expect(group.getAttribute('aria-invalid')).toBeNull();
    expect(group.getAttribute('aria-describedby')).toBeNull();
  });

  it('滑动指示块：有选中项时渲染、无选中项时不渲染', () => {
    const { container } = renderDsl({
      type: 'Segmented',
      props: { options, value: 'day' },
    });
    expect(container.querySelector('[data-slot=segmented-indicator]')).not.toBeNull();

    const { container: unselected } = renderDsl({
      type: 'Segmented',
      props: { options },
    });
    expect(unselected.querySelector('[data-slot=segmented-indicator]')).toBeNull();
  });

  it('Arc 扩展：默认圆角卡片 shape 与 pill 可选、badge/accessory 渲染与优先级', () => {
    const { container } = renderDsl({
      type: 'Segmented',
      props: {
        fullWidth: true,
        value: 'inbox',
        options: [
          { label: '收件箱', value: 'inbox', badge: 3 },
          { label: '已读', value: 'read', badge: 5 },
        ],
      },
    });
    const group = container.querySelector('[data-slot=segmented]')!;
    expect(group.getAttribute('data-shape')).toBe('rounded');
    expect(group.className).toContain('w-full');
    expect(group.className).toContain('rounded-[var(--radius)]');
    const items = container.querySelectorAll('[data-slot=segmented-item]');
    expect(items[0].className).toContain('flex-1');
    expect(items[0].querySelector('[data-slot=segmented-badge]')?.textContent).toBe('3');

    const pill = renderDsl({
      type: 'Segmented',
      props: { shape: 'pill', options },
    }).container.querySelector('[data-slot=segmented]')!;
    expect(pill.getAttribute('data-shape')).toBe('pill');
    expect(pill.className).toContain('rounded-full');
  });

  it('onOptionIntent 在指针进入与聚焦可用项时触发，禁用项不触发；accessory 优先于 badge', () => {
    const intents: (string | number)[] = [];
    const { container } = render(
      <Segmented
        options={[
          { label: '全部', value: 'all', badge: 9, accessory: <b>99</b> },
          { label: '停用', value: 'off', disabled: true },
        ]}
        onOptionIntent={(v) => intents.push(v)}
      />,
    );
    const all = container.querySelector('[data-slot=segmented-item][data-value=all]')!;
    const off = container.querySelector('[data-slot=segmented-item][data-value=off]')!;
    expect(all.querySelector('b')?.textContent).toBe('99');
    expect(all.querySelector('[data-slot=segmented-badge]')).toBeNull();

    fireEvent.pointerEnter(all);
    fireEvent.focus(all);
    expect(intents).toEqual(['all', 'all']);

    fireEvent.pointerEnter(off);
    fireEvent.focus(off);
    expect(intents).toEqual(['all', 'all']);
  });

  it('onValueChange 别名与 onChange 同时触发', async () => {
    const onValueChange = vi.fn();
    const { container } = render(
      <Segmented
        options={options}
        value="day"
        onChange={() => {}}
        onValueChange={onValueChange}
      />,
    );
    fireEvent.click(container.querySelector('[data-slot=segmented-item][data-value=week]')!);
    expect(onValueChange).toHaveBeenCalledWith('week');
  });
});
