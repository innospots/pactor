// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { Check } from 'lucide-react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { BadgeSurface } from '../../src/ui/badge-surface.js';

afterEach(() => {
  cleanup();
});

describe('BadgeSurface (Arc 风格徽标)', () => {
  it('纯文本标签变更时原位切换，退场副本 aria-hidden 且稍后清理', async () => {
    vi.useFakeTimers();
    const { rerender } = render(<BadgeSurface tone="info">Draft</BadgeSurface>);
    expect(screen.getByText('Draft')).toBeTruthy();

    rerender(<BadgeSurface tone="success">Live</BadgeSurface>);
    expect(screen.getByText('Live')).toBeTruthy();
    const outgoing = document.querySelector(
      '[data-slot="badge-label-outgoing"]',
    ) as HTMLElement;
    expect(outgoing).not.toBeNull();
    expect(outgoing.getAttribute('aria-hidden')).toBe('true');
    expect(outgoing.textContent).toBe('Draft');

    act(() => {
      vi.advanceTimersByTime(200);
    });
    expect(
      document.querySelector('[data-slot="badge-label-outgoing"]'),
    ).toBeNull();
    vi.useRealTimers();
  });

  it('非字符串 children 原样渲染；color 覆盖 tone 且保留根节点属性透传', () => {
    render(
      <BadgeSurface tone="danger" color="orchid" aria-label="方法标签" data-testid="b">
        <strong>POST</strong>
      </BadgeSurface>,
    );
    const badge = screen.getByTestId('b');
    expect(badge.getAttribute('data-tone')).toBe('danger');
    expect(badge.getAttribute('data-color')).toBe('orchid');
    expect(badge.getAttribute('aria-label')).toBe('方法标签');
    expect(badge.querySelector('strong')?.textContent).toBe('POST');
  });

  it('icon 优先于 dot，onRemove 触发回调且不冒泡', () => {
    const onRemove = vi.fn();
    const onBadgeClick = vi.fn();
    render(
      <BadgeSurface
        tone="warning"
        icon={<Check />}
        dot
        onRemove={onRemove}
        removeLabel="移除警告"
        onClick={onBadgeClick}
      >
        待审核
      </BadgeSurface>,
    );
    expect(document.querySelector('[data-slot="badge-icon"] svg')).not.toBeNull();
    expect(document.querySelector('[data-slot="badge-dot"]')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: '移除警告' }));
    expect(onRemove).toHaveBeenCalledTimes(1);
    expect(onBadgeClick).not.toHaveBeenCalled();
  });
});
