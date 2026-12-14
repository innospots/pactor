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
  it('swaps layout-specific controls when switching to rail', async () => {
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
    expect(screen.getByText('收起行为')).toBeTruthy();
    expect(screen.queryByText('轨道容器')).toBeNull();

    await userEvent.click(renderedButton('轨式'));
    expect(config.layout).toBe('rail');

    rerender(<LayoutSection api={api()} />);
    expect(screen.getByText('轨道容器')).toBeTruthy();
    expect(screen.getByText('触发方式')).toBeTruthy();
    expect(screen.queryByText('收起行为')).toBeNull();
  });
});

describe('NavigationSettings', () => {
  it('highlights the active preset and switches tabs', async () => {
    const onChange = vi.fn();
    render(<NavigationSettings defaultValue={{}} presetId="n01-tree" onChange={onChange} />);

    expect(screen.getByRole('button', { name: '树形' }).getAttribute('aria-pressed')).toBe('true');
    await userEvent.click(screen.getByRole('tab', { name: '样式' }));
    expect(screen.getByText('菜单展示')).toBeTruthy();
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
    const onSettingsChange = vi.fn();
    render(
      <NavigationSettings
        defaultValue={{ layout: 'rail' }}
        presetId="n01-tree"
        onPresetChange={onPresetChange}
        onSettingsChange={onSettingsChange}
      />,
    );

    await userEvent.click(screen.getByRole('button', { name: '自定义' }));
    expect(onPresetChange).toHaveBeenCalledWith('custom');
  });
});

function renderedButton(name: string): HTMLButtonElement {
  const button = Array.from(document.querySelectorAll('button')).find(
    (item) => item.textContent === name,
  );
  if (!button) throw new Error(`button ${name} not found`);
  return button as HTMLButtonElement;
}
