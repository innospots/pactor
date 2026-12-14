// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { resetAppearanceSettings } from '../src/apply.js';
import { AppearanceStudio } from '../src/react/AppearanceStudio.js';

afterEach(() => {
  cleanup();
  resetAppearanceSettings();
  vi.restoreAllMocks();
});

describe('AppearanceStudio', () => {
  it('submits the whole document through onSubmit', async () => {
    const onSubmit = vi.fn();
    render(<AppearanceStudio onSubmit={onSubmit} />);

    await userEvent.click(screen.getByRole('button', { name: '深色' }));
    await userEvent.click(screen.getByRole('button', { name: '保存' }));

    expect(onSubmit).toHaveBeenCalledTimes(1);
    const document = onSubmit.mock.calls[0]?.[0];
    expect(document.schemaVersion).toBe(1);
    expect(document.appearance.colorMode).toBe('dark');
    expect(typeof document.navigation).toBe('object');
  });

  it('emits onValuesChange while editing and keeps the draft', async () => {
    const onValuesChange = vi.fn();
    render(<AppearanceStudio onValuesChange={onValuesChange} />);

    await userEvent.click(screen.getByRole('button', { name: '深色' }));

    expect(onValuesChange).toHaveBeenCalled();
    expect(onValuesChange.mock.calls.at(-1)?.[0].appearance.colorMode).toBe('dark');
    expect(screen.getByRole('button', { name: '深色' }).getAttribute('aria-pressed')).toBe('true');
  });

  it('adopts initialValues from the data source', () => {
    render(
      <AppearanceStudio
        initialValues={{
          appearance: { colorMode: 'dark', theme: 'ning-ye', density: 'compact' },
        }}
      />,
    );

    expect(document.documentElement.getAttribute('data-pactor-theme')).toBe('dark');
    expect(document.documentElement.getAttribute('data-pactor-size')).toBe('compact');
  });
});
