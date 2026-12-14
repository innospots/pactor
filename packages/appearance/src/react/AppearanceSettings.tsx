'use client';

import { THEMES, type ThemeName } from '@pactor-app/theme';
import { useMemo, useState } from 'react';

import { DEFAULT_APPEARANCE } from '../defaults.js';
import { FONT_FAMILIES } from '../fonts.js';
import { APPEARANCE_PRESETS, CUSTOM_PRESET } from '../presets.js';
import type { AppearanceSection, ColorMode, Density, FontFamilyId, FontScale } from '../schema.js';
import { OptionGroup, SectionTitle, TextField } from './controls.js';

const COLOR_MODE_OPTIONS: ReadonlyArray<{ value: ColorMode; label: string }> = [
  { value: 'light', label: '浅色' },
  { value: 'dark', label: '深色' },
  { value: 'system', label: '跟随系统' },
];

const DENSITY_OPTIONS: ReadonlyArray<{ value: Density; label: string }> = [
  { value: 'compact', label: '紧凑' },
  { value: 'default', label: '标准' },
  { value: 'comfortable', label: '舒适' },
];

const FONT_SCALE_OPTIONS: ReadonlyArray<{ value: FontScale; label: string }> = [
  { value: 'compact', label: '紧凑' },
  { value: 'default', label: '标准' },
  { value: 'comfortable', label: '宽松' },
];

const FONT_FAMILY_OPTIONS = FONT_FAMILIES.map((family) => ({
  value: family.id,
  label: family.label,
}));

export interface AppearanceSettingsProps {
  value?: Partial<AppearanceSection>;
  defaultValue?: Partial<AppearanceSection>;
  onChange?: (next: AppearanceSection) => void;
  /** 限定可选皮肤；缺省展示主题包全部预置 */
  themes?: readonly ThemeName[];
  /** 当前预设 id（仅用于高亮；custom / 空表示自定义） */
  presetId?: string;
  /** 选择外观预设；不回写 appearance 字段，由宿主决定如何套用 */
  onPresetSelect?: (presetId: string) => void;
  className?: string;
}

function mergeAppearance(input?: Partial<AppearanceSection>): AppearanceSection {
  return {
    ...DEFAULT_APPEARANCE,
    ...input,
    font: { ...DEFAULT_APPEARANCE.font, ...input?.font },
  };
}

export function AppearanceSettings({
  value,
  defaultValue,
  onChange,
  themes,
  presetId,
  onPresetSelect,
  className,
}: AppearanceSettingsProps) {
  const controlled = value !== undefined;
  const [internal, setInternal] = useState(() => mergeAppearance(value ?? defaultValue));
  const current = useMemo(
    () => (controlled ? mergeAppearance(value) : internal),
    [controlled, value, internal],
  );

  const themeList = useMemo(
    () => (themes ? THEMES.filter((theme) => themes.includes(theme.name)) : THEMES),
    [themes],
  );

  function commit(next: AppearanceSection) {
    if (!controlled) setInternal(next);
    onChange?.(next);
  }

  function patch(part: Partial<AppearanceSection>) {
    commit({ ...current, ...part, font: { ...current.font, ...part.font } });
  }

  return (
    <div className={`pactor-appearance-stack ${className ?? ''}`.trim()}>
      {onPresetSelect ? (
        <div className="pactor-appearance-presets" role="group" aria-label="外观预设">
          {APPEARANCE_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              className="pactor-appearance-preset"
              aria-pressed={presetId === preset.id}
              onClick={() => onPresetSelect(preset.id)}
            >
              {preset.label}
            </button>
          ))}
          <button
            type="button"
            className="pactor-appearance-preset"
            aria-pressed={!presetId || presetId === CUSTOM_PRESET.id}
            onClick={() => onPresetSelect(CUSTOM_PRESET.id)}
          >
            {CUSTOM_PRESET.label}
          </button>
        </div>
      ) : null}

      <OptionGroup
        label="颜色模式"
        value={current.colorMode}
        options={COLOR_MODE_OPTIONS}
        onChange={(colorMode) => patch({ colorMode })}
      />

      <SectionTitle title="主题" hint="点击色卡切换皮肤" />
      <div className="pactor-appearance-themes" role="group" aria-label="主题">
        <button
          type="button"
          className="pactor-appearance-theme"
          aria-pressed={!current.theme}
          onClick={() => patch({ theme: null })}
        >
          <span className="pactor-appearance-theme-swatch is-host" aria-hidden="true" />
          <span className="pactor-appearance-theme-label">宿主默认</span>
        </button>
        {themeList.map((theme) => (
          <button
            key={theme.name}
            type="button"
            className="pactor-appearance-theme"
            aria-pressed={current.theme === theme.name}
            onClick={() => patch({ theme: theme.name })}
          >
            <span
              className="pactor-appearance-theme-swatch"
              aria-hidden="true"
              style={{ background: theme.color }}
            />
            <span className="pactor-appearance-theme-label">{theme.label}</span>
          </button>
        ))}
      </div>

      <SectionTitle title="布局与文字" />
      <OptionGroup
        label="布局密度"
        hint="控件高度 / 行高 / 导航行距"
        value={current.density}
        options={DENSITY_OPTIONS}
        onChange={(density) => patch({ density })}
      />
      <OptionGroup
        label="字体"
        value={current.font.family}
        options={FONT_FAMILY_OPTIONS}
        onChange={(family) => patch({ font: { ...current.font, family: family as FontFamilyId } })}
      />
      {current.font.family === 'custom' ? (
        <TextField
          label="自定义字体栈"
          hint="如 Inter, 'PingFang SC', sans-serif"
          value={current.font.customFamily ?? ''}
          placeholder="Inter, 'PingFang SC', sans-serif"
          onChange={(customFamily) => patch({ font: { ...current.font, customFamily } })}
        />
      ) : null}
      <OptionGroup
        label="字号"
        hint="仅文本标尺，不改变控件高度"
        value={current.font.scale}
        options={FONT_SCALE_OPTIONS}
        onChange={(scale) => patch({ font: { ...current.font, scale } })}
      />
    </div>
  );
}
