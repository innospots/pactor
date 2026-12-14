'use client';

import { OptionGroup, SectionTitle } from '../controls.js';
import {
  FOLLOW_SIZE_OPTIONS,
  parseSize,
  readNavigationMode,
  sizeValue,
  type NavigationDraftApi,
} from './shared.js';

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

const STRUCTURE_OPTIONS = [
  { value: 'tree', label: '树形' },
  { value: 'accordion', label: '手风琴' },
  { value: 'group', label: '分组' },
] as const;

const OVERLAY_STRUCTURE_OPTIONS = [
  { value: 'list', label: '列表' },
  { value: 'tree', label: '树形' },
  { value: 'accordion', label: '手风琴' },
  { value: 'group', label: '分组' },
] as const;

const COLLAPSE_CONTROL_OPTIONS = [
  { value: 'header', label: '顶部' },
  { value: 'footer', label: '底部' },
  { value: 'edge', label: '边缘' },
  { value: 'external', label: '外部' },
] as const;

/** 布局：当前形态的宽度、收起 / 浮层与区域设置。 */
export function LayoutSection({ api }: { api: NavigationDraftApi }) {
  const { config, resolved: c, update, userMenu } = api;
  const mode = readNavigationMode(config);

  return (
    <div className="pactor-appearance-stack">
      {mode === 'expanded' ? (
        <>
          <SectionTitle title="展开式" hint="宽度与收起" />
          <OptionGroup
            label="宽度"
            value={sizeValue(c.expanded.size)}
            options={FOLLOW_SIZE_OPTIONS}
            onChange={(value) => update(['expanded', 'size'], parseSize(value))}
          />
          <OptionGroup
            label="结构"
            hint="菜单组织方式"
            value={c.expanded.presentation.type}
            options={STRUCTURE_OPTIONS}
            onChange={(value) => update(['expanded', 'presentation', 'type'], value)}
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
          <OptionGroup
            label="折叠控制位置"
            value={c.expanded.collapse.control.position}
            options={COLLAPSE_CONTROL_OPTIONS}
            disabled={!c.expanded.collapse.enabled}
            onChange={(value) => update(['expanded', 'collapse', 'control', 'position'], value)}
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
            label="浮层结构"
            hint="仅二级浮层"
            value={c.secondaryPanel.presentation}
            options={OVERLAY_STRUCTURE_OPTIONS}
            disabled={c.interaction.behavior !== 'expand-secondary'}
            onChange={(value) => update(['secondaryPanel', 'presentation'], value)}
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
            label="浮层结构"
            hint="仅二级浮层"
            value={c.secondaryPanel.presentation}
            options={OVERLAY_STRUCTURE_OPTIONS}
            disabled={c.interaction.behavior !== 'expand-secondary'}
            onChange={(value) => update(['secondaryPanel', 'presentation'], value)}
          />
          <OptionGroup
            label="触发方式"
            value={c.interaction.trigger}
            options={TRIGGER_OPTIONS}
            onChange={(value) => update(['interaction', 'trigger'], value)}
          />
        </>
      ) : null}

      {userMenu ? (
        <>
          <SectionTitle title="区域" hint="账户菜单" />
          <OptionGroup
            label="账户菜单"
            value={userMenu.enabled ? 'on' : 'off'}
            options={[
              { value: 'on', label: '显示' },
              { value: 'off', label: '隐藏' },
            ]}
            onChange={(value) => userMenu.onChange(value === 'on')}
          />
        </>
      ) : null}
    </div>
  );
}
