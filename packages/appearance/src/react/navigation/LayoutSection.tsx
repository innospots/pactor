'use client';

import { OptionGroup, SectionTitle } from '../controls.js';
import {
  applyNavigationMode,
  FOLLOW_SIZE_OPTIONS,
  parseSize,
  readNavigationMode,
  sizeValue,
  type NavigationDraftApi,
  type NavigationMode,
} from './shared.js';

const MODES: ReadonlyArray<{ value: NavigationMode; label: string; hint: string }> = [
  { value: 'expanded', label: '展开式', hint: '完整面板，可收起' },
  { value: 'rail', label: '轨式', hint: '全高图标轨' },
  { value: 'dock', label: 'Dock', hint: '悬浮工具条' },
];

const COLLAPSED_BEHAVIOR_OPTIONS = [
  { value: 'expand-navigation', label: '完整导航' },
  { value: 'expand-primary', label: '一级浮层' },
  { value: 'expand-secondary', label: '二级浮层' },
  { value: 'none', label: '不展开' },
] as const;

const OVERLAY_BEHAVIOR_OPTIONS = [
  { value: 'expand-primary', label: '一级浮层' },
  { value: 'expand-secondary', label: '二级浮层' },
] as const;

const SECONDARY_VARIANT_OPTIONS = [
  { value: 'card', label: '浮动卡片' },
  { value: 'full-height', label: '全高面板' },
] as const;

const TRIGGER_OPTIONS = [
  { value: 'click', label: '点击' },
  { value: 'hover', label: '悬停' },
] as const;

const DOCK_ALIGN_OPTIONS = [
  { value: 'start', label: '顶部' },
  { value: 'center', label: '居中' },
  { value: 'end', label: '底部' },
] as const;

/** 第一种分组：导航形态（展开 / 轨式 / Dock）+ 该形态自己的设置项。 */
export function LayoutSection({ api }: { api: NavigationDraftApi }) {
  const { config, resolved: c, update } = api;
  const mode = readNavigationMode(config);

  return (
    <div className="pactor-appearance-stack">
      <SectionTitle title="导航形态" hint="三种形态各自独立设置" />
      <div className="pactor-appearance-modes" role="radiogroup" aria-label="导航形态">
        {MODES.map((item) => (
          <button
            key={item.value}
            type="button"
            role="radio"
            aria-checked={mode === item.value}
            className="pactor-appearance-mode"
            data-mode={item.value}
            onClick={() => {
              if (item.value === mode) return;
              const next = applyNavigationMode(config, item.value);
              update([], next);
            }}
          >
            <span className="pactor-appearance-mode-shape" aria-hidden="true">
              <span className="pactor-appearance-mode-bar" />
              <span className="pactor-appearance-mode-panel" />
            </span>
            <span className="pactor-appearance-mode-label">{item.label}</span>
            <span className="pactor-appearance-mode-hint">{item.hint}</span>
          </button>
        ))}
      </div>

      {mode === 'expanded' ? (
        <>
          <SectionTitle title="展开式" hint="宽度与收起行为" />
          <OptionGroup
            label="宽度"
            value={sizeValue(c.expanded.size)}
            options={FOLLOW_SIZE_OPTIONS}
            onChange={(value) => update(['expanded', 'size'], parseSize(value))}
          />
          <OptionGroup
            label="允许收起"
            value={c.expanded.collapse.enabled ? 'on' : 'off'}
            options={[
              { value: 'on', label: '开' },
              { value: 'off', label: '关' },
            ]}
            onChange={(value) => update(['expanded', 'collapse', 'enabled'], value === 'on')}
          />
          <OptionGroup
            label="收起行为"
            hint="收起后点击图标"
            value={c.expanded.collapsed.behavior}
            options={COLLAPSED_BEHAVIOR_OPTIONS}
            disabled={!c.expanded.collapse.enabled}
            onChange={(value) => update(['expanded', 'collapsed', 'behavior'], value)}
          />
        </>
      ) : null}

      {mode === 'rail' ? (
        <>
          <SectionTitle title="轨式" hint="宽度与浮层" />
          <OptionGroup
            label="宽度"
            value={sizeValue(c.rail.size)}
            options={FOLLOW_SIZE_OPTIONS}
            onChange={(value) => update(['rail', 'size'], parseSize(value))}
          />
          <OptionGroup
            label="浮层行为"
            value={c.interaction.behavior}
            options={OVERLAY_BEHAVIOR_OPTIONS}
            onChange={(value) => update(['interaction', 'behavior'], value)}
          />
          <OptionGroup
            label="浮层形态"
            hint="仅二级浮层"
            value={c.secondaryPanel.variant}
            options={SECONDARY_VARIANT_OPTIONS}
            disabled={c.interaction.behavior !== 'expand-secondary'}
            onChange={(value) => update(['secondaryPanel', 'variant'], value)}
          />
          <OptionGroup
            label="触发方式"
            value={c.interaction.trigger}
            options={TRIGGER_OPTIONS}
            onChange={(value) => update(['interaction', 'trigger'], value)}
          />
        </>
      ) : null}

      {mode === 'dock' ? (
        <>
          <SectionTitle title="Dock" hint="悬浮工具条" />
          <OptionGroup
            label="宽度"
            value={sizeValue(c.rail.size)}
            options={FOLLOW_SIZE_OPTIONS}
            onChange={(value) => update(['rail', 'size'], parseSize(value))}
          />
          <OptionGroup
            label="对齐"
            value={c.rail.dock.align}
            options={DOCK_ALIGN_OPTIONS}
            onChange={(value) => update(['rail', 'dock', 'align'], value)}
          />
          <OptionGroup
            label="浮层行为"
            value={c.interaction.behavior}
            options={OVERLAY_BEHAVIOR_OPTIONS}
            onChange={(value) => update(['interaction', 'behavior'], value)}
          />
          <OptionGroup
            label="浮层形态"
            hint="仅二级浮层"
            value={c.secondaryPanel.variant}
            options={SECONDARY_VARIANT_OPTIONS}
            disabled={c.interaction.behavior !== 'expand-secondary'}
            onChange={(value) => update(['secondaryPanel', 'variant'], value)}
          />
          <OptionGroup
            label="触发方式"
            value={c.interaction.trigger}
            options={TRIGGER_OPTIONS}
            onChange={(value) => update(['interaction', 'trigger'], value)}
          />
        </>
      ) : null}
    </div>
  );
}
