'use client';

import {
  normalizeNavigationConfig,
  type NavigationAction,
  type NavigationConfig,
  type NavigationItem,
  type NavigationSize,
} from '@pactor-app/ui/ui';
import { useMemo, useState } from 'react';

import {
  CUSTOM_PRESET,
  NAVIGATION_PRESETS,
  applyNavigationPreset,
} from '../presets.js';
import type { AppearanceSettings } from '../schema.js';
import { resolveNavigationVisibility } from '../visibility.js';
import { LayoutSection } from './navigation/LayoutSection.js';
import { StyleSection } from './navigation/StyleSection.js';
import { RegionsSection } from './navigation/RegionsSection.js';
import { setIn, type NavigationTab } from './navigation/shared.js';
import { NavigationPreview } from './preview.js';

const TABS: ReadonlyArray<{ id: NavigationTab; label: string }> = [
  { id: 'layout', label: '布局' },
  { id: 'style', label: '样式' },
  { id: 'regions', label: '区域' },
];

export interface NavigationSettingsProps {
  value?: NavigationConfig;
  defaultValue?: NavigationConfig;
  onChange?: (next: NavigationConfig) => void;
  preview?: boolean;
  previewItems?: readonly NavigationItem[];
  previewSize?: NavigationSize;
  availableActions?: Record<string, NavigationAction>;
  userMenu?: { enabled: boolean; onChange: (enabled: boolean) => void };
  /** 当前文档的 presetId，用于高亮预设卡片 */
  presetId?: string;
  /** 切预设时回传整份 settings（含 meta），不传则只改导航段 */
  onSettingsChange?: (next: AppearanceSettings) => void;
  onPresetChange?: (presetId: string) => void;
  className?: string;
}

export function NavigationSettings({
  value,
  defaultValue,
  onChange,
  preview = true,
  previewItems,
  previewSize,
  availableActions,
  userMenu,
  presetId,
  onSettingsChange,
  onPresetChange,
  className,
}: NavigationSettingsProps) {
  const controlled = value !== undefined;
  const [internal, setInternal] = useState<NavigationConfig>(defaultValue ?? {});
  const [tab, setTab] = useState<NavigationTab>('layout');

  const config = controlled ? value : internal;
  const resolved = useMemo(() => normalizeNavigationConfig(config), [config]);
  const visibility = useMemo(() => resolveNavigationVisibility(config), [config]);

  function commit(next: NavigationConfig) {
    if (!controlled) setInternal(next);
    onChange?.(next);
  }

  function update(path: readonly (string | number)[], nextValue: unknown) {
    commit(setIn(config, path, nextValue) as NavigationConfig);
  }

  function applyPreset(id: string) {
    const current: AppearanceSettings = {
      schemaVersion: 1,
      appearance: {
        colorMode: 'system',
        theme: null,
        density: 'default',
        font: { family: 'system', scale: 'default' },
      },
      navigation: config,
      meta: presetId ? { presetId } : undefined,
    };
    const next = applyNavigationPreset(current, id);
    if (onSettingsChange) onSettingsChange(next);
    else commit(next.navigation);
    onPresetChange?.(next.meta?.presetId ?? 'custom');
  }

  const api = { config, resolved, visibility, update, availableActions, userMenu };

  return (
    <div className={`pactor-appearance ${className ?? ''}`.trim()}>
      <div className="pactor-appearance-presets" role="group" aria-label="导航预设">
        {NAVIGATION_PRESETS.map((preset) => (
          <button
            key={preset.id}
            type="button"
            className="pactor-appearance-preset"
            aria-pressed={presetId === preset.id}
            onClick={() => applyPreset(preset.id)}
          >
            {preset.label}
          </button>
        ))}
        <button
          type="button"
          className="pactor-appearance-preset"
          aria-pressed={presetId === CUSTOM_PRESET.id || !presetId}
          onClick={() => {
            onPresetChange?.(CUSTOM_PRESET.id);
            onSettingsChange?.({
              schemaVersion: 1,
              appearance: {
                colorMode: 'system',
                theme: null,
                density: 'default',
                font: { family: 'system', scale: 'default' },
              },
              navigation: config,
              meta: { presetId: CUSTOM_PRESET.id },
            });
          }}
        >
          {CUSTOM_PRESET.label}
        </button>
      </div>

      <div className="pactor-appearance-layout">
        <div className="pactor-appearance-panel">
          <div className="pactor-appearance-tabs" role="tablist">
            {TABS.map((item) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={tab === item.id}
                className="pactor-appearance-tab"
                onClick={() => setTab(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>
          {tab === 'layout' ? <LayoutSection api={api} /> : null}
          {tab === 'style' ? <StyleSection api={api} /> : null}
          {tab === 'regions' ? <RegionsSection api={api} /> : null}
        </div>
        {preview ? (
          <div className="pactor-appearance-preview">
            <NavigationPreview
              navigation={config}
              items={previewItems}
              size={previewSize}
            />
          </div>
        ) : null}
      </div>
    </div>
  );
}
