// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { LayoutSection } from '../src/react/navigation/LayoutSection.js';
import { NavigationSettings } from '../src/react/NavigationSettings.js';
import { setIn } from '../src/react/navigation/shared.js';
import { normalizeNavigationConfig, type NavigationConfig } from '@pactor-app/ui/ui';
import { resolveNavigationVisibility } from '../src/visibility.js';

// vitest 默认不注入全局 afterEach，@testing-library/react 的自动 cleanup 不会生效
afterEach(() => {
  cleanup();
});

describe('LayoutSection', () => {
  it('offers three modes and swaps per-mode settings', async () => {
    let config: NavigationConfig = { layout: 'expanded' };
    const api = () => ({
      config,
      resolved: normalizeNavigationConfig(config),
      visibility: resolveNavigationVisibility(config),
      update: (path: readonly (string | number)[], value: unknown) => {
        config = setIn(config, path, value) as NavigationConfig;
      },
    });

    const { rerender } = render(<LayoutSection api={api()} />);
    expect(screen.getByRole('radio', { name: /展开式/ })).toBeTruthy();
    expect(screen.getByRole('radio', { name: /Dock/ })).toBeTruthy();
    expect(screen.getByText('收起行为')).toBeTruthy();
    expect(screen.queryByText('浮层行为')).toBeNull();

    await userEvent.click(screen.getByRole('radio', { name: /轨式/ }));
    expect(config.layout).toBe('rail');
    expect(config.rail?.variant).toBe('full-height');

    rerender(<LayoutSection api={api()} />);
    expect(screen.getByText('浮层行为')).toBeTruthy();
    expect(screen.queryByText('收起行为')).toBeNull();
  });
});

describe('NavigationSettings', () => {
  it('filters presets by the current navigation mode', () => {
    const expanded = render(<NavigationSettings defaultValue={{ layout: 'expanded' }} />);
    expect(screen.getByRole('button', { name: '树形' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Dock 面板' })).toBeNull();
    expanded.unmount();

    render(
      <NavigationSettings
        value={{ layout: 'rail', rail: { variant: 'dock' } }}
        onChange={() => {}}
      />,
    );
    expect(screen.getByRole('button', { name: 'Dock 面板' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: '手风琴' })).toBeNull();
  });

  it('only exposes a curated set of fields', () => {
    render(<NavigationSettings defaultValue={{ layout: 'expanded' }} />);
    expect(screen.queryByText('缩进 / px')).toBeNull();
    expect(screen.queryByText('打开延迟')).toBeNull();
    expect(screen.queryByText('图标范围')).toBeNull();
    expect(screen.queryByText('页面级导航')).toBeNull();
  });

  it('does not write any field when custom is chosen', async () => {
    const onPresetChange = vi.fn();
    render(
      <NavigationSettings
        defaultValue={{ layout: 'rail' }}
        presetId="n01-tree"
        onPresetChange={onPresetChange}
      />,
    );

    await userEvent.click(screen.getByRole('button', { name: '自定义' }));
    expect(onPresetChange).toHaveBeenCalledWith('custom');
  });
});
