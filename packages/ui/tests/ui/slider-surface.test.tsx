// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  SliderSurface,
  type SliderValue,
} from '../../src/ui/slider-surface.js';

afterEach(() => {
  cleanup();
});

describe('SliderSurface (Arc 风格滑块)', () => {
  it('单值键盘方向键步进与 Shift/PageUp largeStep，onValueChange 与 onValueCommit 分别触发', () => {
    const onValueChange = vi.fn();
    const onValueCommit = vi.fn();
    function Host() {
      const [v, setV] = useState(20);
      return (
        <SliderSurface
          label="音量"
          value={v}
          onValueChange={(next) => {
            setV(next as number);
            onValueChange(next);
          }}
          onValueCommit={onValueCommit}
          min={0}
          max={100}
          step={5}
        />
      );
    }
    render(<Host />);
    const thumb = screen.getByRole('slider');
    expect(thumb.getAttribute('aria-valuenow')).toBe('20');
    expect(thumb.getAttribute('aria-valuetext')).toBe('20');
    expect(document.querySelector('[data-slot="slider-readout"]')?.textContent).toBe('20');

    fireEvent.keyDown(thumb, { key: 'ArrowRight' });
    expect(onValueChange).toHaveBeenLastCalledWith(25);
    expect(onValueCommit).toHaveBeenLastCalledWith(25);

    // 默认 largeStep 为区间十分之一（10）的倍数对齐 step
    fireEvent.keyDown(thumb, { key: 'ArrowRight', shiftKey: true });
    expect(onValueChange).toHaveBeenLastCalledWith(35);
    fireEvent.keyDown(thumb, { key: 'PageUp' });
    expect(onValueChange).toHaveBeenLastCalledWith(45);
    fireEvent.keyDown(thumb, { key: 'End' });
    expect(onValueChange).toHaveBeenLastCalledWith(100);
    fireEvent.keyDown(thumb, { key: 'Home' });
    expect(onValueChange).toHaveBeenLastCalledWith(0);
  });

  it('range 元组渲染双拇指、thumbLabels 与最小间距约束，边界不交叉', () => {
    const onValueChange = vi.fn();
    function Host() {
      const [v, setV] = useState<[number, number]>([20, 80]);
      return (
        <SliderSurface<[number, number]>
          label="价格"
          value={v}
          onValueChange={(next) => {
            setV(next);
            onValueChange(next);
          }}
          min={0}
          max={100}
          step={5}
          minStepsBetweenThumbs={2}
          thumbLabels={['最低价', '最高价']}
          name="price"
        />
      );
    }
    const { container } = render(<Host />);
    const lowThumb = screen.getByRole('slider', { name: '最低价' });
    const highThumb = screen.getByRole('slider', { name: '最高价' });
    expect(lowThumb.getAttribute('aria-valuemax')).toBe('70');
    expect(highThumb.getAttribute('aria-valuemin')).toBe('30');

    // 低价端 End 最多走到高价端 - gap = 80 - 10 = 70
    fireEvent.keyDown(lowThumb, { key: 'End' });
    expect(onValueChange).toHaveBeenLastCalledWith([70, 80]);
    fireEvent.keyDown(lowThumb, { key: 'ArrowRight' });
    expect(onValueChange).toHaveBeenCalledTimes(1);

    // 高价端 Home 最小走到低价端 + gap = 70 + 10 = 80
    fireEvent.keyDown(screen.getByRole('slider', { name: '最高价' }), { key: 'Home' });
    expect(onValueChange).toHaveBeenCalledTimes(1);

    const hidden = Array.from(
      container.querySelectorAll<HTMLInputElement>('input[type="hidden"]'),
    );
    expect(hidden.map((input) => input.value)).toEqual(['70', '80']);
  });

  it('marks 刻度标签可点击跳转最近拇指并触发提交，format 作用于读数与 aria-valuetext', () => {
    const onValueChange = vi.fn();
    const onValueCommit = vi.fn();
    render(
      <SliderSurface
        label="预算"
        defaultValue={20}
        min={0}
        max={100}
        step={5}
        format={(v) => `$${v}`}
        marks={[
          25,
          { value: 50, label: '中位' },
          { value: 90, label: '上限' },
        ]}
        onValueChange={onValueChange}
        onValueCommit={onValueCommit}
      />,
    );
    expect(screen.getByText('中位')).toBeTruthy();
    expect(document.querySelector('[data-slot="slider-indicator"]')?.getAttribute('style')).toContain('clip-path');

    fireEvent.click(screen.getByText('中位'));
    expect(onValueChange).toHaveBeenCalledWith(50);
    expect(onValueCommit).toHaveBeenCalledWith(50);
    expect(document.querySelector('[data-slot="slider-readout"]')?.textContent).toBe('$50');
    expect(screen.getByRole('slider').getAttribute('aria-valuetext')).toBe('$50');
  });

  it('指针按下轨道吸附并在拖动中连续提交，松开触发 onValueCommit 一次', () => {
    const onValueChange = vi.fn();
    const onValueCommit = vi.fn();
    render(
      <SliderSurface
        ariaLabel="拖动测试"
        defaultValue={0}
        min={0}
        max={100}
        step={1}
        onValueChange={onValueChange}
        onValueCommit={onValueCommit}
      />,
    );
    const track = document.querySelector('[data-slot="slider-track"]') as HTMLElement;
    track.getBoundingClientRect = () =>
      ({
        left: 0,
        right: 200,
        width: 200,
        top: 0,
        bottom: 6,
        height: 6,
        x: 0,
        y: 0,
        toJSON: () => ({}),
      }) as DOMRect;
    const control = document.querySelector('[data-slot="slider-control"]') as HTMLElement;

    fireEvent.pointerDown(control, {
      clientX: 100,
      pointerId: 1,
      button: 0,
      isPrimary: true,
      target: control,
    });
    expect(onValueChange).toHaveBeenLastCalledWith(50);
    fireEvent.pointerMove(control, { clientX: 150, pointerId: 1 });
    expect(onValueChange).toHaveBeenLastCalledWith(75);
    expect(onValueCommit).not.toHaveBeenCalled();
    fireEvent.pointerUp(control, { clientX: 150, pointerId: 1 });
    expect(onValueCommit).toHaveBeenCalledTimes(1);
    expect(onValueCommit).toHaveBeenLastCalledWith(75);
  });

  it('DSL 泛型保留 number 默认类型，同时支持元组 value', () => {
    // 类型层面验证（typecheck 覆盖）：number 与元组两种用法均合法
    const single: SliderValue = 1;
    const pair: SliderValue = [1, 2];
    expect(single).toBe(1);
    expect(pair).toEqual([1, 2]);
  });
});
