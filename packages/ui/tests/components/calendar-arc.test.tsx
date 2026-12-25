// @vitest-environment jsdom
/**
 * Arc 风格 Calendar（CalendarSurface + DSL Calendar）契约：
 * 固定六周网格、圆形滑动选中盘、min/max/disabledDates/disabledWeekdays、
 * month 受控与非受控切换、Today 快捷按钮、键盘导航、i18n 与通用 props。
 */
import type { DslNode } from '@pactor-app/core';
import {
  createRuntimeContext,
  DslRenderer,
  I18nContextProvider,
  registerBuiltinActions,
} from '@pactor-app/runtime';
import { fireEvent, render, screen } from '@testing-library/react';
import { format } from 'date-fns';
import { describe, expect, it, vi } from 'vitest';

import { createComponentRegistry } from '../../src/components/index.js';
import { Calendar as DslCalendar } from '../../src/components/components/Calendar/index.js';
import { CalendarSurface } from '../../src/ui/calendar-surface.js';
import { expectCommonProps, expectEventState, renderDsl } from './helpers.js';

function renderWithLocale(node: DslNode, locale: string) {
  const context = createRuntimeContext({
    locale,
    components: createComponentRegistry(),
  });
  registerBuiltinActions(context.actions);
  const result = render(
    <I18nContextProvider value={context.i18n}>
      <DslRenderer context={context} node={node} />
    </I18nContextProvider>,
  );
  return { context, ...result };
}

describe('CalendarSurface / Arc Calendar', () => {
  it('固定六周网格（6 行 × 7 列 = 42 个 gridcell）与选中圆盘', () => {
    const { container } = render(
      <CalendarSurface value={new Date(2026, 8, 21)} locale="en-US" />,
    );
    expect(container.querySelector('[role="grid"]')).not.toBeNull();
    expect(container.querySelectorAll('[role="row"]')).toHaveLength(6);
    expect(container.querySelectorAll('[role="gridcell"]')).toHaveLength(42);
    const selected = container.querySelector('[aria-selected="true"]');
    expect(selected?.getAttribute('data-date')).toBe('2026-09-21');
    expect(container.querySelector('.pactor-cal-highlight')?.getAttribute('data-visible')).toBe('true');

    fireEvent.click(screen.getByRole('button', { name: 'Next month' }));
    expect(container.querySelectorAll('[role="gridcell"]')).toHaveLength(42);
    expect(container.querySelector('.pactor-cal-heading')?.textContent).toBe('October 2026');
  });

  it('minDate / maxDate 约束可选范围与月份导航边界（aria-disabled）', () => {
    const onChange = vi.fn();
    const { container } = render(
      <CalendarSurface
        defaultMonth={new Date(2026, 8, 1)}
        minDate={new Date(2026, 8, 10)}
        maxDate={new Date(2026, 9, 20)}
        onChange={onChange}
        locale="en-US"
      />,
    );
    const prev = screen.getByRole('button', { name: 'Previous month' });
    const next = screen.getByRole('button', { name: 'Next month' });
    expect(prev.getAttribute('aria-disabled')).toBe('true');
    expect(next.getAttribute('aria-disabled')).toBeNull();

    fireEvent.click(prev);
    expect(container.querySelector('.pactor-cal-heading')?.textContent).toBe('September 2026');

    const day5 = container.querySelector<HTMLButtonElement>('button[data-date="2026-09-05"]')!;
    expect(day5.disabled).toBe(true);
    fireEvent.click(day5);
    expect(onChange).not.toHaveBeenCalled();

    fireEvent.click(next);
    expect(next.getAttribute('aria-disabled')).toBe('true');
    const oct25 = container.querySelector<HTMLButtonElement>('button[data-date="2026-10-25"]')!;
    expect(oct25.disabled).toBe(true);
    const oct20 = container.querySelector<HTMLButtonElement>('button[data-date="2026-10-20"]')!;
    expect(oct20.disabled).toBe(false);
  });

  it('disabledDates 函数与 onMonthChange 回调（传出当月 1 日）', () => {
    const onMonthChange = vi.fn();
    const { container } = render(
      <CalendarSurface
        defaultMonth={new Date(2026, 8, 1)}
        disabledDates={(d) => d.getDay() === 0}
        onMonthChange={onMonthChange}
        locale="en-US"
      />,
    );
    // 2026-09-06 是周日
    expect(container.querySelector<HTMLButtonElement>('button[data-date="2026-09-06"]')!.disabled).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Previous month' }));
    expect(onMonthChange).toHaveBeenCalledTimes(1);
    const arg = onMonthChange.mock.calls[0]![0] as Date;
    expect(arg.getFullYear()).toBe(2026);
    expect(arg.getMonth()).toBe(7);
    expect(arg.getDate()).toBe(1);
  });

  it('键盘导航：方向键跳过禁用日跨月移动，Enter 选中，PageDown 切月', () => {
    const onChange = vi.fn();
    const { container } = render(
      <CalendarSurface
        defaultMonth={new Date(2026, 8, 1)}
        disabledDates={(d) => d.getDay() === 0}
        onChange={onChange}
        locale="en-US"
      />,
    );
    // 2026-09-01 是周二；tabbable 初始落在 09-01
    const start = container.querySelector<HTMLButtonElement>('button[data-date="2026-09-01"]')!;
    expect(start.tabIndex).toBe(0);
    start.focus();
    fireEvent.keyDown(start, { key: 'ArrowDown' });
    // +7 天到 09-08（周二，未禁用）
    const nextDay = container.querySelector<HTMLButtonElement>('button[data-date="2026-09-08"]')!;
    expect(document.activeElement).toBe(nextDay);
    fireEvent.keyDown(nextDay, { key: 'ArrowRight' });
    expect(document.activeElement?.getAttribute('data-date')).toBe('2026-09-09');
    fireEvent.keyDown(document.activeElement!, { key: 'Enter' });
    expect(onChange).toHaveBeenLastCalledWith(new Date(2026, 8, 9));

    fireEvent.keyDown(document.activeElement!, { key: 'PageDown' });
    expect(container.querySelector('.pactor-cal-heading')?.textContent).toBe('October 2026');
    expect(document.activeElement?.getAttribute('data-date')).toBe('2026-10-09');
  });
});

describe('DSL Calendar（Arc 优化）', () => {
  it('showToday + zh-CN i18n：回到本月并选中今天，已选今天时 aria-disabled', async () => {
    const todayIso = format(new Date(), 'yyyy-MM-dd');
    const todayMonthLabel = `${new Date().getFullYear()}年${new Date().getMonth() + 1}月`;
    const { container, context } = renderWithLocale(
      {
        type: 'Calendar',
        props: { value: '2026-09-21', showToday: true },
        events: {
          onChange: { action: 'setState', params: { day: '${event}' } },
        },
      } as DslNode,
      'zh-CN',
    );
    fireEvent.click(screen.getByRole('button', { name: '今天' }));
    await expectEventState(context, 'day', todayIso);
    expect(container.querySelector('.pactor-cal-heading')?.textContent).toBe(todayMonthLabel);
  });

  it('已选中今天且在当月时 Today 按钮 aria-disabled', () => {
    render(<CalendarSurface value={new Date()} showToday locale="zh-CN" texts={{ today: '今天' }} />);
    expect(screen.getByRole('button', { name: '今天' }).getAttribute('aria-disabled')).toBe('true');
    expect(document.querySelector('[aria-current="date"]')?.getAttribute('aria-selected')).toBe('true');
  });

  it('disabledWeekdays / month onMonthChange 的 ISO 字符串契约', () => {
    const onMonthChange = vi.fn();
    const { container } = renderWithLocale(
      {
        type: 'Calendar',
        props: { month: '2026-09', disabledWeekdays: [0, 6], onMonthChange },
      },
      'en-US',
    );
    expect(container.querySelector<HTMLButtonElement>('button[data-date="2026-09-06"]')!.disabled).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Next month' }));
    expect(onMonthChange).toHaveBeenCalledWith('2026-10');
  });

  it('renderDsl 下 disabledDates ISO 数组生效', () => {
    const { container } = renderDsl({
      type: 'Calendar',
      props: { disabledDates: ['2026-09-15'], value: '2026-09-20' },
    });
    expect(container.querySelector<HTMLButtonElement>('button[data-date="2026-09-15"]')!.disabled).toBe(true);
    expect(container.querySelector('[aria-selected="true"]')?.getAttribute('data-date')).toBe('2026-09-20');
  });

  it('i18n：en-US 下月份标题与按钮英文，zh-CN 下中文且周一开头', () => {
    const en = renderWithLocale(
      { type: 'Calendar', props: { month: '2026-12', showToday: true } },
      'en-US',
    );
    expect(en.container.querySelector('.pactor-cal-heading')?.textContent).toBe('December 2026');
    expect(en.container.querySelector('.pactor-cal-weekdays')?.textContent).toBe('SuMoTuWeThFrSa');
    expect(screen.getByRole('button', { name: 'Today' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Previous month' })).toBeTruthy();
    en.unmount();

    const zh = renderWithLocale(
      { type: 'Calendar', props: { month: '2026-12', showToday: true } },
      'zh-CN',
    );
    expect(zh.container.querySelector('.pactor-cal-heading')?.textContent).toBe('2026年12月');
    expect(zh.container.querySelector('.pactor-cal-weekdays')?.textContent).toBe('周一周二周三周四周五周六周日');
  });

  it('纯 React 用法：DslCalendar 独立受控选中与 onChange ISO 值', () => {
    const onChange = vi.fn();
    const { container } = render(
      <DslCalendar value="2026-09-21" onChange={onChange} />,
    );
    fireEvent.click(container.querySelector('button[data-date="2026-09-22"]')!);
    expect(onChange).toHaveBeenCalledWith('2026-09-22');
  });

  it('通用 className / style 作用于独立根节点', () => {
    const { container } = renderDsl({
      type: 'Calendar',
      props: { value: '2026-09-21', className: 'biz-probe', style: { flex: 1, opacity: 0.5 } },
    });
    expectCommonProps(container.firstElementChild);
  });
});
