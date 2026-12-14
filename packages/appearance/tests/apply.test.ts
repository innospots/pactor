// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';

import {
  applyAppearanceSettings,
  appearanceBootstrapScript,
  resetAppearanceSettings,
} from '../src/apply.js';
import { normalizeAppearanceSettings } from '../src/normalize.js';

afterEach(() => {
  resetAppearanceSettings();
});

describe('applyAppearanceSettings', () => {
  it('writes color mode, density and font family', () => {
    const settings = normalizeAppearanceSettings({
      appearance: {
        colorMode: 'dark',
        density: 'compact',
        font: { family: 'pingfang', scale: 'default' },
      },
    }).value;

    applyAppearanceSettings(settings);

    const root = document.documentElement;
    expect(root.getAttribute('data-pactor-theme')).toBe('dark');
    expect(root.getAttribute('data-pactor-size')).toBe('compact');
    expect(root.style.getPropertyValue('--font-sans')).toContain('PingFang SC');
  });

  it('scales text tokens only and removes them on default', () => {
    const comfortable = normalizeAppearanceSettings({
      appearance: { font: { family: 'system', scale: 'comfortable' } },
    }).value;
    applyAppearanceSettings(comfortable);

    const style = document.getElementById('pactor-appearance-text');
    expect(style?.textContent).toContain('--text-base:calc(1rem * 1.0625)');
    expect(style?.textContent).not.toContain('--pactor-control-text');

    applyAppearanceSettings(
      normalizeAppearanceSettings({
        appearance: { font: { family: 'system', scale: 'default' } },
      }).value,
    );
    expect(document.getElementById('pactor-appearance-text')).toBeNull();
  });

  it('produces a bootstrap script with the resolved values', () => {
    const script = appearanceBootstrapScript(
      normalizeAppearanceSettings({
        appearance: { colorMode: 'dark', density: 'comfortable', theme: 'qing-hui' },
      }).value,
    );
    expect(script).toContain("setAttribute('data-pactor-theme','dark')");
    expect(script).toContain("setAttribute('data-pactor-size','comfortable')");
    expect(script).toContain("setAttribute('data-requested-skin','qing-hui')");
  });
});
