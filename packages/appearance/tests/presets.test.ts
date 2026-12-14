import { describe, expect, it } from 'vitest';

import { DEFAULT_APPEARANCE_SETTINGS } from '../src/defaults.js';
import { APPEARANCE_PRESETS, applyAppearancePreset } from '../src/presets.js';

describe('presets', () => {
  it('ships seven appearance presets', () => {
    expect(APPEARANCE_PRESETS.map((preset) => preset.id)).toEqual([
      'a1-host',
      'a2-office',
      'a3-focus',
      'a4-reading',
      'a5-warm',
      'a6-cool',
      'a7-ink',
    ]);
  });

  it('applies an appearance preset and records the preset id', () => {
    const next = applyAppearancePreset(DEFAULT_APPEARANCE_SETTINGS, 'a3-focus');
    expect(next.appearance.colorMode).toBe('dark');
    expect(next.appearance.theme).toBe('ning-ye');
    expect(next.appearance.density).toBe('compact');
    expect(next.appearance.font.family).toBe('pingfang');
    expect(next.appearance.font.scale).toBe('compact');
    expect(next.meta?.presetId).toBe('a3-focus');
  });
});
