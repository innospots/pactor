import { describe, expect, it } from 'vitest';

import { resolveNavigationVisibility } from '../src/visibility.js';

describe('resolveNavigationVisibility', () => {
  it('hides rail fields in expanded layout', () => {
    const v = resolveNavigationVisibility({ layout: 'expanded' });
    expect(v['rail.variant'].hidden).toBe(true);
    expect(v['expanded.size'].enabled).toBe(true);
  });

  it('only enables dock fields for dock variant', () => {
    const dock = resolveNavigationVisibility({ layout: 'rail', rail: { variant: 'dock' } });
    expect(dock['rail.dock'].enabled).toBe(true);
    expect(dock['expanded.size'].hidden).toBe(true);

    const full = resolveNavigationVisibility({ layout: 'rail', rail: { variant: 'full-height' } });
    expect(full['rail.dock'].enabled).toBe(false);
  });

  it('disables hover delays for click trigger', () => {
    const click = resolveNavigationVisibility({ interaction: { trigger: 'click' } });
    expect(click['interaction.openDelay'].enabled).toBe(false);

    const hover = resolveNavigationVisibility({ interaction: { trigger: 'hover' } });
    expect(hover['interaction.openDelay'].enabled).toBe(true);
  });

  it('gates collapsed, indicator and tree-only fields', () => {
    const collapsedOff = resolveNavigationVisibility({
      expanded: { collapse: { enabled: false } },
    });
    expect(collapsedOff['expanded.collapsed.size'].enabled).toBe(false);

    const indicator = resolveNavigationVisibility({
      appearance: { activeStyle: 'indicator' },
    });
    expect(indicator['appearance.indicatorSide'].enabled).toBe(true);

    const soft = resolveNavigationVisibility({ appearance: { activeStyle: 'soft' } });
    expect(soft['appearance.indicatorSide'].enabled).toBe(false);

    const accordion = resolveNavigationVisibility({
      expanded: { presentation: { type: 'accordion' } },
    });
    expect(accordion['expanded.presentation.tree'].enabled).toBe(false);
    expect(accordion['expanded.presentation.accordion'].enabled).toBe(true);
  });
});
