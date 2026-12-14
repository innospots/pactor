// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';

import { DEFAULT_APPEARANCE_SETTINGS } from '../src/defaults.js';
import {
  publishAppearancePreview,
  readAppearancePreview,
  subscribeAppearancePreview,
} from '../src/live-preview.js';

afterEach(() => {
  publishAppearancePreview(null);
});

describe('appearance live preview', () => {
  it('publishes a draft and notifies subscribers', () => {
    const listener = vi.fn();
    const unsubscribe = subscribeAppearancePreview(listener);

    expect(readAppearancePreview()).toBeNull();
    publishAppearancePreview(DEFAULT_APPEARANCE_SETTINGS);

    expect(readAppearancePreview()).toBe(DEFAULT_APPEARANCE_SETTINGS);
    expect(listener).toHaveBeenCalledTimes(1);

    unsubscribe();
    publishAppearancePreview(null);
    expect(readAppearancePreview()).toBeNull();
    expect(listener).toHaveBeenCalledTimes(1);
  });
});
