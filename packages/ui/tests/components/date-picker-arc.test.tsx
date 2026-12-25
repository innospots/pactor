// @vitest-environment jsdom
/**
 * Arc 风格 DatePicker 优化契约（新特性）：
 * 触发器图标与 chevron、single Arc CalendarSurface 与延迟收起、底部清除栏、
 * label / description、formatOptions、min/max/disabledWeekdays 约束、
 * range 悬停区间拉伸预览、激活预设 aria-pressed 与方向键导航、底部摘要与完成按钮。
 */
import { format } from 'date-fns';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { DatePicker } from '../../src/components/components/DatePicker/index.js';
import { expectEventState, renderDsl } from './helpers.js';

afterEach(cleanup);

const currentMonth = format(new Date(), 'yyyy-MM');

function trigger() {
  return document.querySelector<HTMLButtonElement>('[data-slot="datepicker-trigger"]')!;
}

async function openPicker() {
  fireEvent.click(trigger());
  await vi.waitFor(() => {
    expect(document.querySelector('[data-slot="popover-content"]')).not.toBeNull();
  });
}

describe('DatePicker Arc 优化', () => {
  it('触发器：左日历图标 + 右 chevron（打开旋转样式作用域），独立 label 与 description 关联', async () => {
    const { container } = renderDsl({
      type: 'DatePicker',
      props: { label: '开始日期', description: '请选择交付开始日', value: '2026-09-21' },
    });
    const field = container.firstElementChild as HTMLElement;
    expect(field.classList.contains('pactor-dp-field')).toBe(true);
    const label = field.querySelector('label')!;
    expect(label.htmlFor).toBe(trigger().id);
    expect(label.textContent).toBe('开始日期');
    const hintId = trigger().getAttribute('aria-describedby')!;
    expect(field.querySelector(`#${CSS.escape(hintId)}`)?.textContent).toBe('请选择交付开始日');
    expect(trigger().querySelector('.lucide-calendar')).not.toBeNull();
    expect(trigger().querySelector('.lucide-chevron-down')).not.toBeNull();

    await openPicker();
    expect(trigger().getAttribute('aria-expanded')).toBe('true');
  });

  it('single：使用 Arc CalendarSurface，点日期提交后延迟收起并交还焦点给触发器', async () => {
    const { context } = renderDsl({
      type: 'DatePicker',
      props: { value: `${currentMonth}-10` },
      events: { onChange: { action: 'setState', params: { day: '${event}' } } },
    });
    await openPicker();
    expect(document.querySelector('[data-slot="calendar-surface"]')).not.toBeNull();
    expect(document.querySelectorAll('[data-slot="calendar-surface"] [role="row"]')).toHaveLength(6);

    fireEvent.click(document.querySelector('button[data-date="' + currentMonth + '-15"]')!);
    await expectEventState(context, 'day', `${currentMonth}-15`);
    await vi.waitFor(() => {
      expect(document.querySelector('[data-slot="popover-content"]')).toBeNull();
    }, { timeout: 1500 });
  });

  it('single：底部「清除」按钮清空并关闭弹层，状态栏回显选中值', async () => {
    const { context } = renderDsl({
      type: 'DatePicker',
      props: { value: '2026-09-21' },
      events: { onChange: { action: 'setState', params: { day: '${event}' } } },
    });
    await openPicker();
    const footer = document.querySelector('[data-slot="datepicker-footer"]')!;
    expect(footer.textContent).toContain('2026-09-21');
    fireEvent.click(document.querySelector('[data-slot="datepicker-clear"]')!);
    await expectEventState(context, 'day', undefined);
    await vi.waitFor(() => {
      expect(document.querySelector('[data-slot="popover-content"]')).toBeNull();
    });
  });

  it('minDate / maxDate / disabledWeekdays 在 single 与 range 中同时生效', async () => {
    const { unmount } = renderDsl({
      type: 'DatePicker',
      props: {
        minDate: '2026-09-10',
        maxDate: '2026-09-20',
        value: '2026-09-14',
        disabledWeekdays: [0, 6],
      },
    });
    await openPicker();
    // 2026-09-12 是周六
    expect(document.querySelector<HTMLButtonElement>('button[data-date="2026-09-12"]')!.disabled).toBe(true);
    expect(document.querySelector<HTMLButtonElement>('button[data-date="2026-09-09"]')!.disabled).toBe(true);
    expect(document.querySelector<HTMLButtonElement>('button[data-date="2026-09-21"]')!.disabled).toBe(true);
    expect(screen.getByRole('button', { name: '下个月' }).getAttribute('aria-disabled')).toBe('true');
    unmount();

    // range：minDate 边界阻止上一月切换
    renderDsl({
      type: 'DatePicker',
      props: { mode: 'range', value: { start: '2026-09-12', end: '2026-09-15' }, minDate: '2026-09-10' },
    });
    await openPicker();
    const startPanel = document.querySelector('[data-slot="datepicker-start-panel"]')!;
    expect(startPanel.querySelector('.rdp-button_previous')?.getAttribute('aria-disabled')).toBe('true');
  });

  it('range：首击后悬停拉伸预览区间，第二击提交并显示天数摘要，「完成」关闭弹层', async () => {
    const { context } = renderDsl({
      type: 'DatePicker',
      props: { mode: 'range' },
      events: { onChange: { action: 'setState', params: { period: '${event}' } } },
    });
    await openPicker();
    const startPanel = document.querySelector('[data-slot="datepicker-start-panel"]') as HTMLElement;
    const cell15 = within(startPanel).getAllByText('10')[0].closest('td')!;
    expect(cell15.className).not.toContain('calendar-selected-background');

    const day10 = within(startPanel).getAllByText('10')[0].closest('button')!;
    const day15 = within(startPanel).getAllByText('15')[0].closest('button')!;
    fireEvent.click(day10);
    // 悬停 15 号：触发区间预览（产生 calendar-range-background 色带）
    fireEvent.mouseOver(day15);
    expect(document.querySelectorAll('[class*="calendar-range-background"]').length).toBeGreaterThan(0);
    expect(context.state.get('period')).toBeUndefined();

    fireEvent.click(day15);
    await expectEventState(context, 'period', {
      start: `${currentMonth}-10`,
      end: `${currentMonth}-15`,
    });
    const footer = document.querySelector('[data-slot="datepicker-footer"]')!;
    expect(footer.textContent).toContain('6');
    expect(footer.textContent).toContain('天');

    fireEvent.click(document.querySelector('[data-slot="datepicker-done"]')!);
    await vi.waitFor(() => {
      expect(document.querySelector('[data-slot="popover-content"]')).toBeNull();
    });
  });

  it('预设栏：匹配已提交区间时 aria-pressed=true，方向键移动焦点', async () => {
    renderDsl({
      type: 'DatePicker',
      props: { mode: 'range', presets: [{ key: 'thisWeek' }, { key: 'thisMonth' }] },
    });
    await openPicker();
    const rail = document.querySelector('[data-slot="datepicker-presets"]') as HTMLElement;
    const buttons = Array.from(rail.querySelectorAll('button'));
    fireEvent.click(buttons[0]!);
    await vi.waitFor(() => {
      expect(buttons[0]!.getAttribute('aria-pressed')).toBe('true');
    });
    buttons[0]!.focus();
    fireEvent.keyDown(rail, { key: 'ArrowDown' });
    expect(document.activeElement).toBe(buttons[1]);
  });

  it('formatOptions 自定义显示格式（缺省仍为 ISO 字符串）', async () => {
    const { unmount } = renderDsl({
      type: 'DatePicker',
      props: { value: '2026-09-21' },
    });
    expect(trigger().textContent).toContain('2026-09-21');
    unmount();

    renderDsl({
      type: 'DatePicker',
      props: {
        value: '2026-09-21',
        formatOptions: { month: 'short', day: 'numeric', year: 'numeric' },
      },
    });
    expect(trigger().textContent).not.toContain('2026-09-21');
    expect(trigger().textContent).toContain('2026');
  });


  it('分段滚动值：仅变化数字段带滚动方向，textContent 精确不变', () => {
    const { container, rerender } = render(<DatePicker value="2026-09-21" />);
    const triggerEl = container.querySelector('[data-slot="datepicker-trigger"]') as HTMLElement;
    expect(triggerEl.textContent).toBe('2026-09-21');
    const monthPart = Array.from(triggerEl.querySelectorAll('.pactor-dp-roll-part')).find((el) => el.textContent === '09')!;
    expect(monthPart).toBeDefined();

    rerender(<DatePicker value="2026-10-05" />);
    const nextMonth = Array.from(triggerEl.querySelectorAll('.pactor-dp-roll-part')).find((el) => el.textContent === '10')!;
    expect(nextMonth.getAttribute('data-roll-dir')).toBe('1');

    rerender(<DatePicker value="2026-09-01" />);
    const backMonth = Array.from(triggerEl.querySelectorAll('.pactor-dp-roll-part')).find((el) => el.textContent === '09')!;
    expect(backMonth.getAttribute('data-roll-dir')).toBe('-1');
    expect(triggerEl.textContent).toBe('2026-09-01');
  });

  it('弹层普通弹出：range 无 morph 类与包裹层，完成按钮与 Escape 直接关闭', async () => {
    render(<DatePicker mode="range" value={{ start: '2026-09-01', end: '2026-09-21' }} />);
    fireEvent.click(document.querySelector('[data-slot="datepicker-trigger"]')!);
    await vi.waitFor(() => {
      expect(document.querySelector('[data-slot="popover-content"]')).not.toBeNull();
    });
    expect(document.querySelector('.pactor-dp-popover-morph')).toBeNull();
    expect(document.querySelector('.pactor-dp-morph-inner')).toBeNull();
    expect(document.querySelector('.pactor-dp-popover')).not.toBeNull();

    fireEvent.click(document.querySelector('[data-slot="datepicker-done"]')!);
    await vi.waitFor(() => {
      expect(document.querySelector('[data-slot="popover-content"]')).toBeNull();
    });

    fireEvent.click(document.querySelector('[data-slot="datepicker-trigger"]')!);
    await vi.waitFor(() => {
      expect(document.querySelector('[data-slot="popover-content"]')).not.toBeNull();
    });
    fireEvent.keyDown(document.querySelector('[data-slot="popover-content"]')!, { key: 'Escape' });
    await vi.waitFor(() => {
      expect(document.querySelector('[data-slot="popover-content"]')).toBeNull();
    });
  });
});
