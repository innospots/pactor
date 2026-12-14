// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { NavigationSettings } from '../src/react/NavigationSettings.js';

// vitest 默认不注入全局 afterEach，@testing-library/react 的自动 cleanup 不会生效
afterEach(() => {
  cleanup();
});

describe('NavigationSettings', () => {
  it('leads with three modes and no preset group', () => {
    render(<NavigationSettings defaultValue={{ layout: 'expanded' }} />);

    expect(screen.getByRole('radio', { name: /展开式/ })).toBeTruthy();
    expect(screen.getByRole('radio', { name: /轨式/ })).toBeTruthy();
    expect(screen.getByRole('radio', { name: /Dock/ })).toBeTruthy();
    expect(screen.queryByRole('group', { name: '导航样式' })).toBeNull();
    expect(screen.queryByText('预设')).toBeNull();
    expect(screen.queryByRole('tab', { name: '区域' })).toBeNull();
  });

  it('switches mode and shows that mode settings', async () => {
    const onChange = vi.fn();
    const { rerender } = render(
      <NavigationSettings value={{ layout: 'expanded' }} onChange={onChange} />,
    );
    expect(screen.getByText('收起行为')).toBeTruthy();
    expect(screen.getByText('结构')).toBeTruthy();

    await userEvent.click(screen.getByRole('radio', { name: /轨式/ }));
    const railConfig = onChange.mock.calls.at(-1)?.[0];
    expect(railConfig.layout).toBe('rail');
    expect(railConfig.rail.variant).toBe('full-height');

    rerender(<NavigationSettings value={railConfig} onChange={onChange} />);
    expect(screen.queryByText('收起行为')).toBeNull();
    expect(screen.getByText('触发方式')).toBeTruthy();
    // 轨式的结构是 全高一级 / 全高卡片 / 全高面板
    expect(screen.getByRole('button', { name: '全高一级' })).toBeTruthy();
    expect(screen.getByRole('button', { name: '全高卡片' })).toBeTruthy();
    expect(screen.getByRole('button', { name: '全高面板' })).toBeTruthy();
  });

  it('maps the rail structure selection to behavior + panel variant', async () => {
    const onChange = vi.fn();
    render(<NavigationSettings value={{ layout: 'rail' }} onChange={onChange} />);

    await userEvent.click(screen.getByRole('button', { name: '全高面板' }));
    const next = onChange.mock.calls.at(-1)?.[0];
    expect(next.interaction.behavior).toBe('expand-secondary');
    expect(next.secondaryPanel.variant).toBe('full-height');
  });

  it('only exposes a curated set of fields', () => {
    render(<NavigationSettings defaultValue={{ layout: 'expanded' }} />);
    expect(screen.queryByText('缩进 / px')).toBeNull();
    expect(screen.queryByText('打开延迟')).toBeNull();
    expect(screen.queryByText('图标范围')).toBeNull();
    expect(screen.queryByText('页面级导航')).toBeNull();
  });
});
