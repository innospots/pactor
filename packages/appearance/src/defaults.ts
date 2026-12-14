import type { AppearanceSection, AppearanceSettings } from './schema.js';

export const DEFAULT_APPEARANCE: AppearanceSection = {
  colorMode: 'system',
  theme: null,
  density: 'default',
  font: { family: 'system', scale: 'default' },
};

export const DEFAULT_APPEARANCE_SETTINGS: AppearanceSettings = {
  schemaVersion: 1,
  appearance: DEFAULT_APPEARANCE,
  navigation: {},
};
