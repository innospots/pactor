// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { Rating } from '../../src/ui/rating.js';

afterEach(() => {
  cleanup();
});

describe('Rating (ui primitive)', () => {
  it('非受控模式维护内部值，提交回调传出变更值，清空 announcement 播报', () => {
    const onChange = vi.fn();
    render(<Rating ariaLabel="Quality" onChange={onChange} />);
    const group = screen.getByRole('radiogroup', { name: 'Quality' });
    expect(group).toBeTruthy();

    fireEvent.click(screen.getByRole('radio', { name: 'Great, 4 of 5 stars' }));
    expect(onChange).toHaveBeenLastCalledWith(4);
    expect(
      screen.getByRole('radio', { name: 'Great, 4 of 5 stars' }).getAttribute('aria-checked'),
    ).toBe('true');

    fireEvent.click(screen.getByRole('radio', { name: 'Great, 4 of 5 stars' }));
    expect(onChange).toHaveBeenLastCalledWith(0);
    expect(document.querySelector('[data-slot="rate-value-current"]')?.textContent).toBe('Not rated');
  });

  it('allowClear=false 时点击当前值与 Backspace 均不清除；Home/End/数字键跳转并移动焦点', () => {
    const onChange = vi.fn();
    render(<Rating ariaLabel="Rate" allowClear={false} showValue={false} onChange={onChange} />);
    fireEvent.keyDown(screen.getByRole('radio', { name: 'Fair, 2 of 5 stars' }), { key: 'End' });
    expect(onChange).toHaveBeenLastCalledWith(5);
    fireEvent.keyDown(screen.getByRole('radio', { name: 'Excellent, 5 of 5 stars' }), { key: 'Backspace' });
    expect(onChange).toHaveBeenCalledTimes(1);

    fireEvent.keyDown(screen.getByRole('radio', { name: 'Excellent, 5 of 5 stars' }), { key: 'Home' });
    expect(onChange).toHaveBeenLastCalledWith(1);
    fireEvent.keyDown(screen.getByRole('radio', { name: 'Poor, 1 of 5 stars' }), { key: '3' });
    expect(onChange).toHaveBeenLastCalledWith(3);
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Good, 3 of 5 stars');
  });

  it('allowHalf 时 Tab 停靠在精确当前值（半星 radio），方向键按 0.5 步进', () => {
    const onChange = vi.fn();
    render(<Rating ariaLabel="Half" allowHalf defaultValue={2.5} showValue={false} onChange={onChange} />);
    const halfRadio = screen.getByRole('radio', { name: '2.5 of 5 stars' });
    expect(halfRadio.getAttribute('tabindex')).toBe('0');
    expect(halfRadio.getAttribute('aria-checked')).toBe('true');

    fireEvent.keyDown(halfRadio, { key: 'ArrowUp' });
    expect(onChange).toHaveBeenLastCalledWith(3);
    expect(screen.getByRole('radio', { name: '3 of 5 stars' }).getAttribute('tabindex')).toBe('0');
  });

  it('半星 + allowHalf 不默认整星词，整数与半星均回退数字显示', () => {
    render(<Rating ariaLabel="HalfText" allowHalf defaultValue={3.5} />);
    expect(document.querySelector('[data-slot="rate-value-current"]')?.textContent).toBe('3.5 / 5');
  });

  it('readOnly + description + name：静态 img、描述关联与隐藏表单 input', () => {
    const { container } = render(
      <Rating label="体验评分" value={4.5} readOnly allowHalf showValue={false} description="来自 120 条评价" name="score" />,
    );
    const img = screen.getByRole('img');
    expect(img.getAttribute('aria-label')).toBe('体验评分: 4.5 / 5');
    expect(screen.getByText('来自 120 条评价')).toBeTruthy();
    expect(screen.queryByRole('radio')).toBeNull();
    const input = container.querySelector('input[type="hidden"]') as HTMLInputElement;
    expect(input.name).toBe('score');
    expect(input.value).toBe('4.5');
  });

  it('鼠标悬停预览改变填充与文字，移出后恢复当前提交值', () => {
    render(
      <Rating
        ariaLabel="Hover"
        value={2}
        showValue
        valueLabels={['差', '一般', '好', '很好', '极佳']}
      />,
    );
    const cells = Array.from(
      document.querySelectorAll<HTMLElement>('[data-slot=rate-star]'),
    );
    cells.forEach((cell, index) => {
      cell.getBoundingClientRect = () =>
        ({
          left: index * 36,
          right: index * 36 + 36,
          width: 36,
          top: 0,
          bottom: 36,
          height: 36,
          x: index * 36,
          y: 0,
          toJSON: () => ({}),
        }) as DOMRect;
    });

    const currentText = () =>
      document.querySelector('[data-slot="rate-value-current"]')?.textContent;
    fireEvent.pointerMove(cells[3], { clientX: 3 * 36 + 18, pointerType: 'mouse' });
    expect(currentText()).toBe('很好');

    fireEvent.pointerLeave(document.querySelector('[data-slot=rate-stars]')!, {
      pointerType: 'mouse',
    });
    expect(currentText()).toBe('一般');
  });
});
