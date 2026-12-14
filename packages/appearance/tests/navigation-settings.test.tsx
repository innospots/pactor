// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';

import { LayoutSection } from '../src/react/navigation/LayoutSection.js';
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

function renderedButton(name: string): HTMLButtonElement {
  const button = Array.from(document.querySelectorAll('button')).find(
    (item) => item.textContent === name,
  );
  if (!button) throw new Error(`button ${name} not found`);
  return button as HTMLButtonElement;
}
