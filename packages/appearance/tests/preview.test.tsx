// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { NavigationPreview } from '../src/react/preview.js';

// vitest 默认不注入全局 afterEach，@testing-library/react 的自动 cleanup 不会生效
afterEach(() => {
  cleanup();
});

describe('NavigationPreview', () => {
  it('renders the navigation surface with the given config', () => {
    const { container } = render(
      <NavigationPreview
        navigation={{ layout: 'expanded', appearance: { display: 'icon-label' } }}
      />,
    );
    expect(container.querySelector('[data-slot="navigation"]')).not.toBeNull();
    expect(container.textContent).toContain('工作台');
  });
});
