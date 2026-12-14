'use client';

import { OptionGroup, SectionTitle } from '../controls.js';
import {
  FOLLOW_SIZE_OPTIONS,
  parseSize,
  sizeValue,
  type NavigationDraftApi,
} from './shared.js';

const LAYOUT_OPTIONS = [
  { value: 'expanded', label: '展开式' },
  { value: 'rail', label: '轨式' },
] as const;

const RAIL_VARIANT_OPTIONS = [
  { value: 'full-height', label: '全高' },
  { value: 'dock', label: 'Dock' },
] as const;

const DOCK_ALIGN_OPTIONS = [
  { value: 'start', label: '顶部' },
  { value: 'center', label: '居中' },
  { value: 'end', label: '底部' },
] as const;

const COLLAPSED_BEHAVIOR_OPTIONS = [
  { value: 'expand-navigation', label: '完整导航' },
  { value: 'expand-primary', label: '一级浮层' },
  { value: 'expand-secondary', label: '二级浮层' },
  { value: 'none', label: '不展开' },
] as const;

const TRIGGER_OPTIONS = [
  { value: 'click', label: '点击' },
  { value: 'hover', label: '悬停' },
] as const;

const OVERLAY_BEHAVIOR_OPTIONS = [
  { value: 'expand-primary', label: '一级浮层' },
  { value: 'expand-secondary', label: '二级浮层' },
] as const;

const SECONDARY_VARIANT_OPTIONS = [
  { value: 'card', label: '浮动卡片' },
  { value: 'full-height', label: '全高面板' },
] as const;

export function LayoutSection({ api }: { api: NavigationDraftApi }) {
  const { resolved: c, visibility: v, update } = api;
  const rail = c.layout === 'rail';
  const dock = rail && c.rail.variant === 'dock';

  return (
    <div className="pactor-appearance-stack">
      <SectionTitle title="布局" hint="形态与宽度" />
      <OptionGroup
        label="布局形式"
        value={c.layout}
        options={LAYOUT_OPTIONS}
        onChange={(value) => update(['layout'], value)}
      />

      {rail ? (
        <>
          <OptionGroup
            label="轨道容器"
            value={c.rail.variant}
            options={RAIL_VARIANT_OPTIONS}
            onChange={(value) => update(['rail', 'variant'], value)}
          />
          <OptionGroup
            label="宽度"
            hint="rail.size"
            value={sizeValue(c.rail.size)}
            options={FOLLOW_SIZE_OPTIONS}
            onChange={(value) => update(['rail', 'size'], parseSize(value))}
          />
          <OptionGroup
            label="Dock 对齐"
            hint="仅 Dock"
            value={c.rail.dock.align}
            options={DOCK_ALIGN_OPTIONS}
            disabled={!dock}
            onChange={(value) => update(['rail', 'dock', 'align'], value)}
          />
        </>
      ) : (
        <>
          <OptionGroup
            label="宽度"
            hint="expanded.size"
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
            hint="收起态点击图标"
            value={c.expanded.collapsed.behavior}
            options={COLLAPSED_BEHAVIOR_OPTIONS}
            disabled={!v['expanded.collapsed.behavior'].enabled}
            onChange={(value) => update(['expanded', 'collapsed', 'behavior'], value)}
          />
        </>
      )}

      {rail ? (
        <>
          <SectionTitle title="交互" hint="轨式浮层" />
          <OptionGroup
            label="触发方式"
            value={c.interaction.trigger}
            options={TRIGGER_OPTIONS}
            onChange={(value) => update(['interaction', 'trigger'], value)}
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
            disabled={!v.secondaryPanel.enabled}
            onChange={(value) => update(['secondaryPanel', 'variant'], value)}
          />
        </>
      ) : null}
    </div>
  );
}
