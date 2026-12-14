// @vitest-environment jsdom
import { render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { AppearanceProvider } from '../src/react/context.js';
import { resetAppearanceSettings } from '../src/apply.js';

afterEach(() => {
  resetAppearanceSettings();
});

describe('AppearanceProvider', () => {
  it('applies default settings on mount and cleans up on unmount', () => {
    const view = render(
      <AppearanceProvider
        defaultSettings={{ appearance: { density: 'compact', colorMode: 'dark' } }}
      >
        <div>content</div>
      </AppearanceProvider>,
    );

    expect(document.documentElement.getAttribute('data-pactor-size')).toBe('compact');
    expect(document.documentElement.getAttribute('data-pactor-theme')).toBe('dark');

    view.unmount();
    expect(document.documentElement.getAttribute('data-pactor-size')).toBeNull();
  });
});
