import { describe, expect, it, vi } from 'vitest';

import { DEFAULT_APPEARANCE_SETTINGS } from '../src/defaults.js';
import { normalizeAppearanceSettings } from '../src/normalize.js';

describe('normalizeAppearanceSettings', () => {
  it('returns defaults for empty input', () => {
    const { value } = normalizeAppearanceSettings(undefined);
    expect(value).toEqual(DEFAULT_APPEARANCE_SETTINGS);
  });

  it('falls back invalid enums and reports once', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { value, warnings } = normalizeAppearanceSettings({
      appearance: { colorMode: 'blue', density: 'huge', theme: 'nope' },
    });
    expect(value.appearance.colorMode).toBe('system');
    expect(value.appearance.density).toBe('default');
    expect(value.appearance.theme).toBeNull();
    expect(warnings).toHaveLength(3);
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });

  it('keeps a known theme, custom font and preset id', () => {
    const { value } = normalizeAppearanceSettings({
      schemaVersion: 1,
      appearance: {
        colorMode: 'dark',
        theme: 'qing-hui',
        density: 'compact',
        font: { family: 'custom', customFamily: '  Inter, sans-serif  ', scale: 'comfortable' },
      },
      navigation: { layout: 'rail' },
      meta: { presetId: 'a3-focus' },
    });
    expect(value.appearance.theme).toBe('qing-hui');
    expect(value.appearance.font).toEqual({
      family: 'custom',
      customFamily: 'Inter, sans-serif',
      scale: 'comfortable',
    });
    expect(value.navigation).toEqual({ layout: 'rail' });
    expect(value.meta?.presetId).toBe('a3-focus');
  });
});
