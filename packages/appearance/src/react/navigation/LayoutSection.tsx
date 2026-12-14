'use client';

import { NumberField, OptionGroup, SectionTitle, TextField } from '../controls.js';
import {
  FOLLOW_SIZE_OPTIONS,
  parseSize,
  sizeValue,
  type NavigationDraftApi,
} from './shared.js';

const LAYOUT_OPTIONS = [
  { value: 'expanded', label: '展开式' },
  { value: 'rail', label: '轨式 / Dock' },
] as const;

const RAIL_VARIANT_OPTIONS = [
  { value: 'full-height', label: '全高' },
  { value: 'dock', label: 'Dock' },
] as const;

const DOCK_ALIGN_OPTIONS = [
  { value: 'start', label: '顶部 / 起始' },
  { value: 'center', label: '居中' },
  { value: 'end', label: '底部 / 末端' },
] as const;

const COLLAPSE_TARGET_OPTIONS = [
  { value: 'collapsed', label: '紧凑收起' },
  { value: 'hidden', label: '完全隐藏' },
] as const;

const COLLAPSE_CONTROL_OPTIONS = [
  { value: 'header', label: '顶部' },
  { value: 'footer', label: '底部' },
  { value: 'edge', label: '边缘' },
  { value: 'external', label: '外部' },
] as const;

const COLLAPSED_BEHAVIOR_OPTIONS = [
  { value: 'none', label: '无展开' },
  { value: 'expand-primary', label: '一级浮层' },
  { value: 'expand-navigation', label: '完整导航' },
  { value: 'expand-secondary', label: '二级浮层' },
] as const;

const MENU_SCOPE_OPTIONS = [
  { value: 'module', label: '一级模块' },
  { value: 'leaf', label: '全部入口' },
] as const;

export function LayoutSection({ api }: { api: NavigationDraftApi }) {
  const { resolved: c, visibility: v, update } = api;
  const dock = c.rail.dock;

  return (
    <div className="pactor-appearance-stack">
      <SectionTitle title="基础布局" hint="面板 / 轨道宽度" />
      <OptionGroup
        label="布局形式"
        value={c.layout}
        options={LAYOUT_OPTIONS}
        onChange={(value) => update(['layout'], value)}
      />
      <OptionGroup
        label="轨道容器"
        hint="仅轨式"
        value={c.rail.variant}
        options={RAIL_VARIANT_OPTIONS}
        disabled={!v['rail.variant'].enabled}
        onChange={(value) => update(['rail', 'variant'], value)}
      />
      <OptionGroup
        label="展开宽度"
        hint="expanded.size"
        value={sizeValue(c.expanded.size)}
        options={FOLLOW_SIZE_OPTIONS}
        disabled={!v['expanded.size'].enabled}
        onChange={(value) => update(['expanded', 'size'], parseSize(value))}
      />
      <OptionGroup
        label="常驻宽度"
        hint="rail.size"
        value={sizeValue(c.rail.size)}
        options={FOLLOW_SIZE_OPTIONS}
        disabled={!v['rail.size'].enabled}
        onChange={(value) => update(['rail', 'size'], parseSize(value))}
      />
      <OptionGroup
        label="收起宽度"
        hint="collapsed.size"
        value={sizeValue(c.expanded.collapsed.size)}
        options={FOLLOW_SIZE_OPTIONS}
        disabled={!v['expanded.collapsed.size'].enabled}
        onChange={(value) => update(['expanded', 'collapsed', 'size'], parseSize(value))}
      />
      <OptionGroup
        label="Dock 对齐"
        hint="仅 Dock"
        value={dock.align}
        options={DOCK_ALIGN_OPTIONS}
        disabled={!v['rail.dock'].enabled}
        onChange={(value) => update(['rail', 'dock', 'align'], value)}
      />
      <NumberField
        label="Dock 偏移"
        hint="offset"
        value={dock.offset}
        min={0}
        max={64}
        suffix="px"
        disabled={!v['rail.dock'].enabled}
        onChange={(value) => update(['rail', 'dock', 'offset'], value)}
      />
      <NumberField
        label="Dock 内边距"
        hint="padding"
        value={dock.padding}
        min={0}
        max={32}
        suffix="px"
        disabled={!v['rail.dock'].enabled}
        onChange={(value) => update(['rail', 'dock', 'padding'], value)}
      />
      <NumberField
        label="Dock 间距"
        hint="gap"
        value={dock.gap}
        min={0}
        max={32}
        suffix="px"
        disabled={!v['rail.dock'].enabled}
        onChange={(value) => update(['rail', 'dock', 'gap'], value)}
      />
      <TextField
        label="Dock 最大高度"
        hint="maxHeight"
        value={dock.maxHeight}
        disabled={!v['rail.dock'].enabled}
        onChange={(value) => update(['rail', 'dock', 'maxHeight'], value)}
      />
      <OptionGroup
        label="Dock 圆角"
        value={dock.radius}
        options={['none', 'sm', 'md', 'lg', 'xl', 'full'].map((value) => ({ value, label: value.toUpperCase() }))}
        disabled={!v['rail.dock'].enabled}
        onChange={(value) => update(['rail', 'dock', 'radius'], value)}
      />
      <OptionGroup
        label="Dock 阴影"
        value={dock.shadow}
        options={['none', 'sm', 'md', 'lg', 'xl'].map((value) => ({ value, label: value.toUpperCase() }))}
        disabled={!v['rail.dock'].enabled}
        onChange={(value) => update(['rail', 'dock', 'shadow'], value)}
      />
      <OptionGroup
        label="预留常驻宽度"
        hint="reserve"
        value={dock.reserve ? 'on' : 'off'}
        options={[{ value: 'on', label: '开' }, { value: 'off', label: '关' }]}
        disabled={!v['rail.dock'].enabled}
        onChange={(value) => update(['rail', 'dock', 'reserve'], value === 'on')}
      />

      <SectionTitle title="展开与收起" hint="仅展开式" />
      <OptionGroup
        label="允许收起"
        value={c.expanded.collapse.enabled ? 'on' : 'off'}
        options={[{ value: 'on', label: '开' }, { value: 'off', label: '关' }]}
        disabled={!v['expanded.collapse.enabled'].enabled}
        onChange={(value) => update(['expanded', 'collapse', 'enabled'], value === 'on')}
      />
      <OptionGroup
        label="收起目标"
        value={c.expanded.collapse.target}
        options={COLLAPSE_TARGET_OPTIONS}
        disabled={!v['expanded.collapse.target'].enabled}
        onChange={(value) => update(['expanded', 'collapse', 'target'], value)}
      />
      <OptionGroup
        label="状态记忆"
        hint="布局 + 节点展开"
        value={c.expanded.collapse.remember ? 'on' : 'off'}
        options={[{ value: 'on', label: '开' }, { value: 'off', label: '关' }]}
        disabled={!v['expanded.collapse.remember'].enabled}
        onChange={(value) => update(['expanded', 'collapse', 'remember'], value === 'on')}
      />
      <OptionGroup
        label="折叠控制位置"
        value={c.expanded.collapse.control.position}
        options={COLLAPSE_CONTROL_OPTIONS}
        disabled={!v['expanded.collapse.control'].enabled}
        onChange={(value) => update(['expanded', 'collapse', 'control', 'position'], value)}
      />
      <OptionGroup
        label="收起行为"
        hint="收起态点击图标"
        value={c.expanded.collapsed.behavior}
        options={COLLAPSED_BEHAVIOR_OPTIONS}
        disabled={!v['expanded.collapsed.behavior'].enabled}
        onChange={(value) => update(['expanded', 'collapsed', 'behavior'], value)}
      />
      <OptionGroup
        label="菜单范围"
        value={c.expanded.collapsed.menuScope}
        options={MENU_SCOPE_OPTIONS}
        disabled={!v['expanded.collapsed.menuScope'].enabled}
        onChange={(value) => update(['expanded', 'collapsed', 'menuScope'], value)}
      />
    </div>
  );
}
