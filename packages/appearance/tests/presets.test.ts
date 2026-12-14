import { normalizeNavigationConfig } from '@pactor-app/ui/ui';
import { describe, expect, it } from 'vitest';

import { DEFAULT_APPEARANCE_SETTINGS } from '../src/defaults.js';
import {
  APPEARANCE_PRESETS,
  NAVIGATION_PRESETS,
  applyAppearancePreset,
  applyNavigationPreset,
} from '../src/presets.js';

describe('presets', () => {
  it('ships seven appearance presets and nine navigation presets', () => {
    expect(APPEARANCE_PRESETS.map((preset) => preset.id)).toEqual([
      'a1-host',
      'a2-office',
      'a3-focus',
      'a4-reading',
      'a5-warm',
      'a6-cool',
      'a7-ink',
    ]);
    expect(NAVIGATION_PRESETS).toHaveLength(9);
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

  it('applies dock presets with the expected rail config', () => {
    const next = applyNavigationPreset(DEFAULT_APPEARANCE_SETTINGS, 'n08-dock-card');
    const config = normalizeNavigationConfig(next.navigation);
    expect(config.layout).toBe('rail');
    expect(config.rail.variant).toBe('dock');
    expect(config.interaction.behavior).toBe('expand-secondary');
    expect(config.secondaryPanel.variant).toBe('card');
    expect(next.meta?.presetId).toBe('n08-dock-card');
  });

  it('marks custom without touching fields', () => {
    const next = applyAppearancePreset(DEFAULT_APPEARANCE_SETTINGS, 'custom');
    expect(next.appearance).toEqual(DEFAULT_APPEARANCE_SETTINGS.appearance);
    expect(next.meta?.presetId).toBe('custom');
  });
});
