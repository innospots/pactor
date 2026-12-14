// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AppearanceSettings } from '../src/react/AppearanceSettings.js';

// vitest 默认不注入全局 afterEach，@testing-library/react 的自动 cleanup 不会生效
afterEach(() => {
  cleanup();
});

describe('AppearanceSettings', () => {
  it('emits appearance changes without touching navigation', async () => {
    const onChange = vi.fn();
    render(<AppearanceSettings onChange={onChange} />);

    await userEvent.click(screen.getByRole('button', { name: '深色' }));
    expect(onChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ colorMode: 'dark' }),
    );
  });

  it('renders presets only when a handler is provided', async () => {
    const onPresetSelect = vi.fn();
    const { rerender } = render(<AppearanceSettings />);
    expect(screen.queryByRole('button', { name: '深色专注' })).toBeNull();

    rerender(<AppearanceSettings presetId="a2-office" onPresetSelect={onPresetSelect} />);
    const preset = screen.getByRole('button', { name: '深色专注' });
    expect(screen.getByRole('button', { name: '办公浅色' }).getAttribute('aria-pressed')).toBe('true');

    await userEvent.click(preset);
    expect(onPresetSelect).toHaveBeenCalledWith('a3-focus');
  });

  it('reveals a custom font stack input only for custom family', async () => {
    render(<AppearanceSettings />);
    expect(screen.queryByLabelText('自定义字体栈')).toBeNull();

    await userEvent.click(screen.getByRole('button', { name: '自定义' }));
    expect(screen.getByLabelText('自定义字体栈')).not.toBeNull();
  });
});
