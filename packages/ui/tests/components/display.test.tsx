// @vitest-environment jsdom
import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { Alert, Card, Flex, Grid } from '../../src/components/index.js';
import { renderDsl } from './helpers.js';

describe('Button', () => {
  it('variant 映射：variant: primary 渲染 shadcn default 变体（bg-primary）', () => {
    renderDsl({
      type: 'Button',
      props: { text: '保存', variant: 'primary' },
    });

    const button = screen.getByRole('button', { name: '保存' });
    expect(button.className).toContain('bg-primary');
  });

  it('size / disabled 通用 props 映射', () => {
    renderDsl({
      type: 'Button',
      props: { text: '删除', size: 'small', disabled: true },
    });

    const button = screen.getByRole('button', { name: '删除' });
    expect(button.className).toContain('h-(--pactor-control-height-sm)');
    expect(button).toHaveProperty('disabled', true);
  });

  it('danger 映射 destructive 变体', () => {
    renderDsl({
      type: 'Button',
      props: { text: '删除', danger: true },
    });

    const button = screen.getByRole('button', { name: '删除' });
    expect(button.className).toContain('bg-destructive');
  });

  it('onClick 事件触发动作', async () => {
    const { context } = renderDsl({
      type: 'Button',
      props: { text: '点我' },
      events: { onClick: { action: 'setState', params: { clicked: true } } },
    });

    screen.getByRole('button', { name: '点我' }).click();
    await vi.waitFor(() => {
      expect(context.state.get('clicked')).toBe(true);
    });
  });

  it('icon 在文本前渲染图标；loading 时图标位由旋转图标取代', () => {
    renderDsl({
      type: 'Button',
      props: { text: '保存', icon: 'check' },
    });

    const button = screen.getByRole('button', { name: '保存' });
    const icon = button.querySelector('[data-slot=icon]');
    expect(icon).not.toBeNull();
    // 图标为按钮首个子节点（位于文本之前）
    expect(button.firstChild).toBe(icon);

    renderDsl({
      type: 'Button',
      props: { text: '提交', icon: 'check', loading: true },
    });
    const loadingButton = screen.getByRole('button', { name: '提交' });
    expect(loadingButton.querySelector('[data-slot=icon]')).toBeNull();
    expect(loadingButton.querySelector('.animate-spin')).not.toBeNull();
  });

  it('tooltip：focus 按钮展示提示浮层，点击行为不受影响', async () => {
    const { context } = renderDsl({
      type: 'Button',
      props: { text: '删除', tooltip: '不可恢复' },
      events: { onClick: { action: 'setState', params: { clicked: true } } },
    });

    const button = screen.getByRole('button', { name: '删除' });
    fireEvent.focus(button);
    expect(await screen.findByText('不可恢复')).toBeTruthy();

    button.click();
    await vi.waitFor(() => {
      expect(context.state.get('clicked')).toBe(true);
    });
  });
});

describe('Alert', () => {
  it('variant: success 渲染 success 语义类与文本（role=alert）', () => {
    render(<Alert message="操作成功" variant="success" />);

    const alert = screen.getByRole('alert');
    expect(alert.className).toContain('text-(--alert-success-fg)');
    expect(screen.getByText('操作成功')).toBeTruthy();
  });

  it('variant: error 映射 destructive 语义类', () => {
    render(<Alert message="失败" description="请重试" variant="error" />);

    const alert = screen.getByRole('alert');
    expect(alert.className).toContain('text-(--alert-destructive-fg)');
    expect(screen.getByText('请重试')).toBeTruthy();
  });

  it('缺省不渲染图标', () => {
    render(<Alert message="提示" variant="info" />);

    expect(screen.getByRole('alert').querySelector('svg')).toBeNull();
  });

  it('showIcon：按 variant 渲染默认图标', () => {
    render(<Alert message="操作成功" variant="success" showIcon />);

    expect(screen.getByRole('alert').querySelector('svg[data-slot=icon]')).toBeTruthy();
  });

  it('icon：自定义图标名（隐含 showIcon，白名单外渲染占位并标 data-unknown）', () => {
    const { unmount } = render(<Alert message="下载完成" icon="download" />);
    expect(
      screen.getByRole('alert').querySelector('svg[data-slot=icon]:not([data-unknown])'),
    ).toBeTruthy();
    unmount();

    render(<Alert message="未知图标" icon="not-a-real-icon" />);
    expect(
      screen.getByRole('alert').querySelector('svg[data-unknown="not-a-real-icon"]'),
    ).toBeTruthy();
  });
});

describe('Page / Card / Flex', () => {
  it('Page 渲染标题与内容区', () => {
    renderDsl({
      type: 'Page',
      props: { title: '客户列表' },
      children: [{ type: 'Button', props: { text: '新建' } }],
    });

    expect(screen.getByText('客户列表')).toBeTruthy();
    expect(screen.getByRole('button', { name: '新建' })).toBeTruthy();
  });

  it('Card 渲染标题与 children', () => {
    render(
      <Card title="概览">
        <span>内容</span>
      </Card>,
    );

    expect(screen.getByText('概览')).toBeTruthy();
    expect(screen.getByText('内容')).toBeTruthy();
  });

  it('Flex direction 映射 flex-col', () => {
    const { container } = render(
      <Flex direction="vertical" gap={8}>
        <span>a</span>
        <span>b</span>
      </Flex>,
    );

    const flex = container.firstElementChild;
    expect(flex?.className).toContain('flex-col');
    expect((flex as HTMLElement).style.gap).toBe('8px');
  });

  it('Flex wrap 映射换行工具类：true / false / wrap-reverse', () => {
    const { container, rerender } = render(<Flex wrap>内容</Flex>);
    expect(container.firstElementChild?.className).toContain('flex-wrap');

    rerender(<Flex wrap="wrap-reverse">内容</Flex>);
    expect(container.firstElementChild?.className).toContain(
      'flex-wrap-reverse',
    );

    rerender(<Flex wrap={false}>内容</Flex>);
    expect(container.firstElementChild?.className).toContain('flex-nowrap');

    // 未声明时不输出换行类（沿用 CSS 默认 nowrap）
    rerender(<Flex>内容</Flex>);
    expect(container.firstElementChild?.className).not.toContain('flex-wrap');
  });
});

describe('Panel', () => {
  it('渲染 header（左 title）与内容区 children', () => {
    renderDsl({
      type: 'Panel',
      props: { title: '基本信息' },
      children: [{ type: 'Button', props: { text: '编辑' } }],
    });

    const title = screen.getByText('基本信息');
    expect(title.getAttribute('data-slot')).toBe('panel-title');
    expect(title.parentElement?.className).toContain('border-b');
    expect(screen.getByRole('button', { name: '编辑' })).toBeTruthy();
  });

  it('extra 在 header 右端渲染 DSL 子树', () => {
    const { container } = renderDsl({
      type: 'Panel',
      props: {
        title: '订单',
        extra: [{ type: 'Button', props: { text: '导出', variant: 'link' } }],
      },
    });

    const extra = container.querySelector('[data-slot=panel-extra]');
    expect(extra).toBeTruthy();
    expect(extra?.querySelector('button')?.textContent).toBe('导出');
  });

  it('bordered 缺省 true 渲染边框与阴影；false 去除', () => {
    const { container, unmount } = renderDsl({
      type: 'Panel',
      props: { title: 'a' },
    });
    const panel = container.querySelector('[data-slot=panel]')!;
    expect(panel.className).toContain('border');
    expect(panel.className).toContain('shadow-xs');
    unmount();

    const { container: c2 } = renderDsl({
      type: 'Panel',
      props: { title: 'a', bordered: false },
    });
    const panel2 = c2.querySelector('[data-slot=panel]')!;
    expect(panel2.className).toContain('border-transparent');
    expect(panel2.className).not.toContain('shadow-xs');
  });

  it('无 title 与 extra 时不渲染 header', () => {
    const { container } = renderDsl({
      type: 'Panel',
      children: [{ type: 'Text', props: { text: '仅内容' } }],
    });

    expect(container.querySelector('[data-slot=panel-header]')).toBeNull();
    screen.getByText('仅内容');
  });

  it('icon 渲染在标题前', () => {
    const { container } = renderDsl({
      type: 'Panel',
      props: { title: '流程控制', icon: 'git-branch' },
    });

    const title = container.querySelector('[data-slot=panel-title]')!;
    expect(title.querySelector('[data-slot=icon]')).toBeTruthy();
    expect(title.textContent).toContain('流程控制');
  });

  it('collapsible：header 右端渲染折叠按钮，点击卸载 / 恢复内容区', () => {
    const { container } = renderDsl({
      type: 'Panel',
      props: { title: '流程控制', collapsible: true },
      children: [{ type: 'Text', props: { text: '面板内容' } }],
    });

    const toggle = container.querySelector('[data-slot=panel-toggle]')!;
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    screen.getByText('面板内容');

    fireEvent.click(toggle);
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByText('面板内容')).toBeNull();
    expect(container.querySelector('[data-slot=panel]')?.getAttribute('data-state')).toBe('closed');

    fireEvent.click(toggle);
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    screen.getByText('面板内容');
  });

  it('collapsible=false 时不渲染折叠按钮，内容常驻', () => {
    const { container } = renderDsl({
      type: 'Panel',
      props: { title: '流程控制' },
      children: [{ type: 'Text', props: { text: '常驻内容' } }],
    });

    expect(container.querySelector('[data-slot=panel-toggle]')).toBeNull();
    screen.getByText('常驻内容');
  });

  it('通用 props：className / style / id 作用于根节点', () => {
    const { container } = renderDsl({
      type: 'Panel',
      props: { id: 'sec-1', className: 'mt-4', style: { maxWidth: 480 } },
    });

    const panel = container.querySelector('[data-slot=panel]') as HTMLElement;
    expect(panel.id).toBe('sec-1');
    expect(panel.className).toContain('mt-4');
    expect(panel.style.maxWidth).toBe('480px');
  });
});

describe('Grid', () => {
  it('columns: 2 时两个子项以两列网格渲染', () => {
    const { container } = render(
      <Grid columns={2}>
        <span>左</span>
        <span>右</span>
      </Grid>,
    );

    const grid = container.querySelector('[data-slot=grid]');
    expect(grid?.getAttribute('data-columns')).toBe('2');
    expect((grid as HTMLElement).style.gridTemplateColumns).toContain(
      'repeat(2',
    );
    expect(container.querySelectorAll('[data-slot=grid-item]')).toHaveLength(2);
  });
});

describe('Statistic', () => {
  it('value 支持表达式解析后的数值', async () => {
    const { context } = renderDsl(
      {
        type: 'Statistic',
        props: { title: '总数', value: '${data.summary.total}' },
      },
      {
        dataSources: {
          summary: { type: 'static', value: { total: 128 }, autoLoad: true },
        },
      },
    );

    // 未经 PageRuntime 时手动触发 autoLoad
    await act(async () => {
      await context.data.init();
    });

    await vi.waitFor(() => {
      expect(screen.getByText('128')).toBeTruthy();
    });
    expect(screen.getByText('总数')).toBeTruthy();
  });
});

describe('Renderer 组合渲染', () => {
  it('Renderer 渲染 Card + Button 组合为对应内置组件', () => {
    renderDsl({
      type: 'Card',
      props: { title: '面板' },
      children: [
        { type: 'Button', props: { text: '确定', variant: 'primary' } },
      ],
    });

    expect(screen.getByText('面板')).toBeTruthy();
    expect(screen.getByRole('button', { name: '确定' }).className).toContain(
      'bg-primary',
    );
  });
});

describe('Card 圆角档位（rounded）', () => {
  it('缺省为 rounded-lg（--radius 基准）', () => {
    const { container } = renderDsl({ type: 'Card', props: { title: '默认' } });
    const card = container.querySelector('[data-slot=card]')!;
    expect(card.className).toContain('rounded-lg');
  });

  it('rounded: sm 时根节点类名为 rounded-sm', () => {
    const { container } = renderDsl({
      type: 'Card',
      props: { title: '紧凑卡片', rounded: 'sm' },
    });
    const card = container.querySelector('[data-slot=card]')!;
    expect(card.className).toContain('rounded-sm');
    expect(card.className).not.toContain('rounded-lg');
  });
});

describe('Card hoverable / contentClassName / onClick', () => {
  it('hoverable 时根节点带手型与 hover 高亮类', () => {
    const { container } = renderDsl({
      type: 'Card',
      props: { hoverable: true },
    });
    const card = container.querySelector('[data-slot=card]')!;
    expect(card.className).toContain('cursor-pointer');
    expect(card.className).toContain('hover:border-primary/50');
    expect(card.className).toContain('hover:bg-accent/50');
  });

  it('contentClassName 应用到内容区（CardContent）', () => {
    const { container } = renderDsl({
      type: 'Card',
      props: {
        contentClassName: 'flex flex-1 flex-col items-center justify-center',
      },
      children: [{ type: 'Text', props: { text: '新建插件' } }],
    });
    const content = container.querySelector('[data-slot=card-content]')!;
    expect(content.className).toContain('items-center');
    expect(content.className).toContain('justify-center');
    expect(screen.getByText('新建插件')).toBeTruthy();
  });

  it('hoverable 卡片 onClick 触发事件动作', () => {
    const onAction = vi.fn();
    const { container } = render(
      <Card hoverable onClick={onAction}>
        <span>新建</span>
      </Card>,
    );
    fireEvent.click(container.querySelector('[data-slot=card]')!);
    expect(onAction).toHaveBeenCalledTimes(1);
  });
});

describe('Card extra（title 行右端内容）', () => {
  it('extra 经 card-action 槽位渲染在标题行右端（Button 可点）', () => {
    const { container } = renderDsl({
      type: 'Card',
      props: {
        title: '趋势分析',
        extra: [{ type: 'Button', props: { text: '导出' } }],
      },
      children: [{ type: 'Text', props: { text: '图表区' } }],
    });

    const header = container.querySelector('[data-slot=card-header]')!;
    const action = header.querySelector('[data-slot=card-action]')!;
    expect(action.textContent).toContain('导出');
    expect(screen.getByText('趋势分析')).toBeTruthy();
    expect(screen.getByText('图表区')).toBeTruthy();
  });

  it('仅 extra（无 title）也渲染标题行；无 title 无 extra 不渲染 CardHeader', () => {
    const withExtra = renderDsl({
      type: 'Card',
      props: { extra: [{ type: 'Text', props: { text: '右端说明' } }] },
      children: [{ type: 'Text', props: { text: '内容' } }],
    });
    expect(
      withExtra.container.querySelector('[data-slot=card-header]'),
    ).not.toBeNull();
    withExtra.unmount();

    const plain = renderDsl({
      type: 'Card',
      children: [{ type: 'Text', props: { text: '内容' } }],
    });
    expect(plain.container.querySelector('[data-slot=card-header]')).toBeNull();
  });

  it('loading 时内容区以 Skeleton 骨架占位，标题行保留，children 不渲染', () => {
    const { container } = renderDsl({
      type: 'Card',
      props: { title: '趋势分析', loading: true },
      children: [{ type: 'Text', props: { text: '图表区' } }],
    });

    const loading = container.querySelector('[data-slot=card-loading]')!;
    expect(loading.querySelectorAll('[data-slot=skeleton]').length).toBe(3);
    expect(screen.getByText('趋势分析')).toBeTruthy();
    expect(screen.queryByText('图表区')).toBeNull();
  });
});
