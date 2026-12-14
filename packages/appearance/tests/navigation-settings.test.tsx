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
  it('switches to rail and disables expanded-only fields', async () => {
    let config: NavigationConfig = { layout: 'expanded' };
    const { rerender } = render(
      <LayoutSection
        api={{
          config,
          resolved: normalizeNavigationConfig(config),
          visibility: resolveNavigationVisibility(config),
          update: (path, value) => {
            config = setIn(config, path, value) as NavigationConfig;
          },
        }}
      />,
    );

    await userEvent.click(renderedButton('轨式 / Dock'));

    expect(config.layout).toBe('rail');
    rerender(
      <LayoutSection
        api={{
          config,
          resolved: normalizeNavigationConfig(config),
          visibility: resolveNavigationVisibility(config),
          update: (path, value) => {
            config = setIn(config, path, value) as NavigationConfig;
          },
        }}
      />,
    );
    expect(renderedButton('展开式').disabled).toBe(false);
    expect(renderedButton('XS').disabled).toBe(true);
  });
});

describe('NavigationSettings', () => {
  it('highlights the active preset and switches tabs', async () => {
    const onChange = vi.fn();
    render(<NavigationSettings defaultValue={{}} presetId="n01-tree" onChange={onChange} />);

    expect(screen.getByRole('button', { name: '树形' }).getAttribute('aria-pressed')).toBe('true');
    await userEvent.click(screen.getByRole('tab', { name: '样式' }));
    expect(screen.getByText('结构细节')).toBeTruthy();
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
    const next = onSettingsChange.mock.calls.at(-1)?.[0];
    expect(next.navigation).toEqual({ layout: 'rail' });
  });
});

function renderedButton(name: string): HTMLButtonElement {
  const button = Array.from(document.querySelectorAll('button')).find(
    (item) => item.textContent === name,
  );
  if (!button) throw new Error(`button ${name} not found`);
  return button as HTMLButtonElement;
}
