// @vitest-environment jsdom
/**
 * 扩展展示类组件契约（spec: shadcn-extended-components / 展示类组件）：
 * Badge / Avatar / Skeleton / Separator / Kbd / Spinner / Empty /
 * AspectRatio / Progress 的 props 映射、DSL 子树与通用 props。
 */
import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { Badge } from '../../src/components/components/Badge/index.js';

import { COMMON_PROPS_PROBE, expectCommonProps, renderDsl } from './helpers.js';

const COMMON_PROPS = COMMON_PROPS_PROBE;

describe('Badge', () => {
  it('variant: secondary 渲染 secondary 样式且文本为 DSL text', () => {
    renderDsl({
      type: 'Badge',
      props: { text: '草稿', variant: 'secondary' },
    });

    const badge = screen.getByText('草稿').closest('[data-slot="badge"]')!;
    expect(badge).not.toBeNull();
    expect(badge.className).toContain('bg-secondary');
  });

  it.each([
    ['default', 'bg-primary'],
    ['secondary', 'bg-secondary'],
    ['destructive', 'bg-destructive'],
    ['outline', 'border-border'],
  ] as const)('variant: %s 映射对应语义类', (variant, expectedClass) => {
    renderDsl({ type: 'Badge', props: { text: 'x', variant } });

    const badge = screen.getByText('x').closest('[data-slot="badge"]')!;
    expect(badge.className).toContain(expectedClass);
  });

  it('通用 props 作用于根节点', () => {
    const { container } = renderDsl({
      type: 'Badge',
      props: { text: 'x', ...COMMON_PROPS },
    });
    expectCommonProps(container.querySelector('[data-slot=badge]'));
  });

  it('Arc 模式：tone/color 软色调属性、icon/dot、outline/pill 与 onRemove 回调', () => {
    let removed = false;
    renderDsl({
      type: 'Badge',
      props: {
        text: '运行中',
        tone: 'success',
        icon: 'check',
        dot: true,
        outline: true,
        pill: true,
        size: 'sm',
      },
    });
    const badge = screen.getByText('运行中').closest('[data-slot="badge"]')!;
    expect(badge.getAttribute('data-tone')).toBe('success');
    expect(badge.getAttribute('data-size')).toBe('sm');
    expect(badge.classList.contains('pactor-badge-arc')).toBe(true);
    expect(badge.classList.contains('rounded-full')).toBe(true);
    // icon 存在时忽略 dot
    expect(badge.querySelector('[data-slot="badge-icon"]')).not.toBeNull();
    expect(badge.querySelector('[data-slot="badge-dot"]')).toBeNull();

    renderDsl({
      type: 'Badge',
      props: { text: 'GET', color: 'teal', dot: true },
    });
    const methodBadge = screen.getByText('GET').closest('[data-slot="badge"]')!;
    expect(methodBadge.getAttribute('data-color')).toBe('teal');
    expect(methodBadge.querySelector('[data-slot="badge-dot"]')).not.toBeNull();

    const { container } = render(
      <Badge text="可移除" tone="info" onRemove={() => { removed = true; }} />,
    );
    fireEvent.click(container.querySelector('[data-slot="badge-remove"]')!);
    expect(removed).toBe(true);
  });
});

describe('Avatar', () => {
  it('无 src 时渲染 fallback 占位文本', () => {
    renderDsl({
      type: 'Avatar',
      props: { alt: '张三', fallback: '张' },
    });

    expect(screen.getByText('张')).toBeTruthy();
  });

  it('通用 props 作用于根节点', () => {
    const { container } = renderDsl({
      type: 'Avatar',
      props: { fallback: '张', ...COMMON_PROPS },
    });
    expectCommonProps(container.querySelector('[data-slot=avatar]'));
  });
});

describe('Skeleton', () => {
  it('shape: circle 渲染圆形且应用 width / height', () => {
    const { container } = renderDsl({
      type: 'Skeleton',
      props: { shape: 'circle', width: 48, height: 48 },
    });

    const skeleton = container.querySelector('[data-slot=skeleton]') as HTMLElement;
    expect(skeleton.className).toContain('rounded-full');
    expect(skeleton.style.width).toBe('48px');
    expect(skeleton.style.height).toBe('48px');
  });

  it('shape: line / rect 缺省尺寸渲染', () => {
    for (const shape of ['line', 'rect'] as const) {
      const { container, unmount } = renderDsl({
        type: 'Skeleton',
        props: { shape },
      });
      expect(container.querySelector('[data-slot=skeleton]')).not.toBeNull();
      unmount();
    }
  });

  it('通用 props 作用于根节点', () => {
    const { container } = renderDsl({
      type: 'Skeleton',
      props: { ...COMMON_PROPS },
    });
    expectCommonProps(container.querySelector('[data-slot=skeleton]'));
  });
});

describe('Separator', () => {
  it('orientation: vertical 渲染垂直分隔线', () => {
    const { container } = renderDsl({
      type: 'Separator',
      props: { orientation: 'vertical' },
    });

    const separator = container.querySelector('[data-slot=separator]')!;
    expect(separator.getAttribute('data-orientation')).toBe('vertical');
  });

  it('缺省渲染 horizontal', () => {
    const { container } = renderDsl({ type: 'Separator' });

    const separator = container.querySelector('[data-slot=separator]')!;
    expect(separator.getAttribute('data-orientation')).toBe('horizontal');
  });

  it('缺省外边距随方向：horizontal 上下、vertical 左右', () => {
    const { container, unmount } = renderDsl({ type: 'Separator' });
    expect(
      container.querySelector('[data-slot=separator]')!.className,
    ).toContain('my-4');
    unmount();

    const { container: vContainer } = renderDsl({
      type: 'Separator',
      props: { orientation: 'vertical' },
    });
    expect(
      vContainer.querySelector('[data-slot=separator]')!.className,
    ).toContain('mx-4');
  });

  it('className 可覆盖缺省外边距（tailwind-merge 去重）', () => {
    const { container } = renderDsl({
      type: 'Separator',
      props: { className: 'my-0' },
    });

    const cls = container.querySelector('[data-slot=separator]')!.className;
    expect(cls).toContain('my-0');
    expect(cls).not.toContain('my-4');
  });

  it('通用 props 作用于根节点', () => {
    const { container } = renderDsl({
      type: 'Separator',
      props: { ...COMMON_PROPS },
    });
    expectCommonProps(container.querySelector('[data-slot=separator]'));
  });
});

describe('Kbd', () => {
  it('渲染键盘按键样式文本', () => {
    const { container } = renderDsl({ type: 'Kbd', props: { text: '⌘K' } });

    const kbd = container.querySelector('kbd')!;
    expect(kbd.textContent).toBe('⌘K');
  });

  it('通用 props 作用于根节点', () => {
    const { container } = renderDsl({
      type: 'Kbd',
      props: { text: 'K', ...COMMON_PROPS },
    });
    expectCommonProps(container.querySelector('[data-slot=kbd]'));
  });
});

describe('Spinner', () => {
  it('渲染加载指示器（role=status）', () => {
    renderDsl({ type: 'Spinner' });

    expect(screen.getByRole('status')).toBeTruthy();
  });

  it('size: lg 映射大尺寸类', () => {
    renderDsl({ type: 'Spinner', props: { size: 'lg' } });

    expect(screen.getByRole('status').getAttribute('class')).toContain('size-6');
  });

  it('通用 props 作用于根节点', () => {
    const { container } = renderDsl({
      type: 'Spinner',
      props: { ...COMMON_PROPS },
    });
    expectCommonProps(container.querySelector('[data-slot=spinner]'));
  });
});

describe('Empty', () => {
  it('渲染 title / description 与 children 操作区', () => {
    renderDsl({
      type: 'Empty',
      props: { title: '暂无数据', description: '创建一条记录试试' },
      children: [{ type: 'Button', props: { text: '新建' } }],
    });

    expect(screen.getByText('暂无数据')).toBeTruthy();
    expect(screen.getByText('创建一条记录试试')).toBeTruthy();
    expect(screen.getByRole('button', { name: '新建' })).toBeTruthy();
  });

  it('通用 props 作用于根节点', () => {
    const { container } = renderDsl({
      type: 'Empty',
      props: { title: '空', ...COMMON_PROPS },
    });
    expectCommonProps(container.querySelector('[data-slot=empty]'));
  });
});

describe('AspectRatio', () => {
  it('ratio: 16/9 按比例约束渲染 children', () => {
    const { container } = renderDsl({
      type: 'AspectRatio',
      props: { ratio: '16/9' },
      children: [{ type: 'Text', props: { text: '内容' } }],
    });

    const root = container.querySelector('[data-slot=aspect-ratio]') as HTMLElement;
    expect(root.style.aspectRatio).toBe('16/9');
    expect(screen.getByText('内容')).toBeTruthy();
  });

  it('通用 props 作用于根节点', () => {
    const { container } = renderDsl({
      type: 'AspectRatio',
      props: { ratio: 1, ...COMMON_PROPS },
    });
    expectCommonProps(container.querySelector('[data-slot=aspect-ratio]'));
  });
});

describe('Progress', () => {
  it('value 渲染对应百分比进度条', () => {
    renderDsl({ type: 'Progress', props: { value: 40 } });

    const bar = screen.getByRole('progressbar');
    expect(bar.getAttribute('aria-valuenow')).toBe('40');
  });

  it('value 支持表达式解析后的数字', async () => {
    const { context } = renderDsl(
      {
        type: 'Progress',
        props: { value: '${data.progress}' },
      },
      {
        dataSources: {
          progress: { type: 'static', value: 72, autoLoad: true },
        },
      },
    );

    // 未经 PageRuntime 时手动触发 autoLoad
    await act(async () => {
      await context.data.init();
    });

    await vi.waitFor(() => {
      expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('72');
    });
  });

  it('通用 props 作用于根节点', () => {
    const { container } = renderDsl({
      type: 'Progress',
      props: { value: 10, ...COMMON_PROPS },
    });
    expectCommonProps(container.querySelector('[data-slot=progress]'));
  });
});

describe('Icon', () => {
  it('按 name 渲染 lucide 图标（kebab-case）', () => {
    const { container } = renderDsl({ type: 'Icon', props: { name: 'check-circle' } });

    const icon = container.querySelector('[data-slot=icon]');
    expect(icon).not.toBeNull();
    expect(icon!.tagName.toLowerCase()).toBe('svg');
    expect(icon!.getAttribute('data-unknown')).toBeNull();
  });

  it('name 支持 PascalCase（ArrowRight → arrow-right）', () => {
    const { container } = renderDsl({ type: 'Icon', props: { name: 'ArrowRight' } });

    expect(container.querySelector('[data-slot=icon]')).not.toBeNull();
    expect(
      container.querySelector('[data-slot=icon]')!.getAttribute('data-unknown'),
    ).toBeNull();
  });

  it('未知名渲染占位图标并标 data-unknown，不抛错', () => {
    const { container } = renderDsl({ type: 'Icon', props: { name: 'no-such-icon' } });

    const icon = container.querySelector('[data-slot=icon]');
    expect(icon).not.toBeNull();
    expect(icon!.getAttribute('data-unknown')).toBe('no-such-icon');
    // 占位图标跟随上下文文本色（currentColor），不硬编码 muted——
    // 避免在 danger 等有色按钮上撞色
    expect(icon!.getAttribute('class')).not.toContain('text-muted-foreground');
  });

  it('lucide 规范名别名命中（trash-2 / circle-check 等不落入占位）', () => {
    const { container } = renderDsl({ type: 'Icon', props: { name: 'trash-2' } });

    const icon = container.querySelector('[data-slot=icon]');
    expect(icon).not.toBeNull();
    expect(icon!.getAttribute('data-unknown')).toBeNull();
    expect(icon!.getAttribute('class')).toContain('lucide-trash-2');
  });

  it.each([
    'chevrons-up-down',
    'file-text',
    'panel-left',
    'panel-right-open',
    'square',
    'history',
    'rotate-ccw',
    'quote',
    'chat',
    'share',
  ] as const)('chat 收敛图标名 %s 直通命中（spec: chat-icon-convergence）', (name) => {
    const { container } = renderDsl({ type: 'Icon', props: { name } });

    const icon = container.querySelector('[data-slot=icon]');
    expect(icon).not.toBeNull();
    expect(icon!.getAttribute('data-unknown')).toBeNull();
  });

  it.each(['coffee', 'pause'] as const)(
    '演示控制条图标名 %s 直通命中（Presentation 播放 / 休息）',
    (name) => {
      const { container } = renderDsl({ type: 'Icon', props: { name } });

      const icon = container.querySelector('[data-slot=icon]');
      expect(icon).not.toBeNull();
      expect(icon!.getAttribute('data-unknown')).toBeNull();
    },
  );

  it.each([
    ['sm', '16'],
    ['default', '20'],
    ['lg', '24'],
  ] as const)('size: %s 映射为 %spx', (size, px) => {
    const { container } = renderDsl({ type: 'Icon', props: { name: 'check', size } });

    const icon = container.querySelector('[data-slot=icon]')!;
    expect(icon.getAttribute('width')).toBe(px);
    expect(icon.getAttribute('height')).toBe(px);
  });

  it('size 数字直接作 px；color / strokeWidth 透传', () => {
    const { container } = renderDsl({
      type: 'Icon',
      props: { name: 'check', size: 32, color: 'red', strokeWidth: 3 },
    });

    const icon = container.querySelector('[data-slot=icon]')!;
    expect(icon.getAttribute('width')).toBe('32');
    expect(icon.getAttribute('stroke')).toBe('red');
    expect(icon.getAttribute('stroke-width')).toBe('3');
  });

  it('通用 props 作用于根节点（svg 的 class 经 getAttribute 断言）', () => {
    const { container } = renderDsl({
      type: 'Icon',
      props: { name: 'check', ...COMMON_PROPS },
    });

    const icon = container.querySelector('[data-slot=icon]')!;
    expect(icon.getAttribute('class')).toContain('biz-probe');
    expect((icon as HTMLElement).style.flexGrow).toBe('1');
    expect((icon as HTMLElement).style.opacity).toBe('0.5');
  });
});

describe('Text', () => {
  it.each([
    ['small', 'text-[length:var(--pactor-control-text-sm)]'],
    ['large', 'text-[length:var(--pactor-control-text-lg)]'],
  ] as const)('size: %s 映射字号类 %s（密度令牌）', (size, cls) => {
    renderDsl({
      type: 'Text',
      props: { text: '正文', size },
    });

    expect(screen.getByText('正文').className).toContain(cls);
  });

  it('size 缺省（middle）继承字号：不挂字号类', () => {
    renderDsl({
      type: 'Text',
      props: { text: '正文' },
    });

    const el = screen.getByText('正文');
    expect(el.className).not.toContain('text-xs');
    expect(el.className).not.toContain('text-lg');
  });
});
