'use client';

import { NumberField, OptionGroup, SectionTitle } from '../controls.js';
import { FOLLOW_SIZE_OPTIONS, parseSize, sizeValue, type NavigationDraftApi } from './shared.js';

const DISPLAY_OPTIONS = [
  { value: 'icon', label: '仅图标' },
  { value: 'icon-label', label: '图标+文字' },
  { value: 'label', label: '仅文字' },
] as const;

const DIRECTION_OPTIONS = [
  { value: 'horizontal', label: '左右' },
  { value: 'vertical', label: '上下' },
] as const;

const STRUCTURE_OPTIONS = [
  { value: 'tree', label: '树形' },
  { value: 'accordion', label: '手风琴' },
  { value: 'group', label: '分组' },
] as const;

const TREE_STYLE_OPTIONS = [
  { value: 'line', label: '连接线' },
  { value: 'indent', label: '缩进' },
  { value: 'minimal', label: '极简' },
  { value: 'nested', label: '层级背景' },
] as const;

const INDENT_OPTIONS = [
  { value: '12', label: '12' },
  { value: '16', label: '16' },
  { value: '20', label: '20' },
  { value: '24', label: '24' },
] as const;

const EXPAND_ICON_OPTIONS = [
  { value: 'chevron', label: '箭头' },
  { value: 'triangle', label: '三角' },
  { value: 'plus-minus', label: '加减' },
] as const;

const EXPAND_MODE_OPTIONS = [
  { value: 'multiple', label: '多开' },
  { value: 'single-sibling', label: '同级单开' },
] as const;

const PARENT_ACTION_OPTIONS = [
  { value: 'expand', label: '展开' },
  { value: 'navigate', label: '跳转' },
  { value: 'split', label: '分离' },
] as const;

const ACCORDION_MODE_OPTIONS = [
  { value: 'single', label: '单开' },
  { value: 'multiple', label: '多开' },
] as const;

const ACCORDION_STYLE_OPTIONS = [
  { value: 'plain', label: '普通' },
  { value: 'card', label: '卡片' },
  { value: 'divider', label: '分隔线' },
] as const;

const GROUP_STYLE_OPTIONS = [
  { value: 'plain', label: '文字标题' },
  { value: 'divider', label: '分隔线' },
  { value: 'card', label: '卡片' },
  { value: 'hidden', label: '隐藏标题' },
] as const;

const DEFAULT_EXPANDED_OPTIONS = [
  { value: 'none', label: '无' },
  { value: 'first-level', label: '一级' },
  { value: 'active-path', label: '当前路径' },
  { value: 'all', label: '全部' },
] as const;

const TRIGGER_OPTIONS = [
  { value: 'click', label: '点击' },
  { value: 'hover', label: '悬停' },
] as const;

const BEHAVIOR_OPTIONS = [
  { value: 'expand-primary', label: '一级浮层' },
  { value: 'expand-secondary', label: '二级浮层' },
] as const;

const SECONDARY_VARIANT_OPTIONS = [
  { value: 'card', label: '浮动卡片' },
  { value: 'full-height', label: '全高面板' },
] as const;

const SECONDARY_PRESENTATION_OPTIONS = [
  { value: 'list', label: '列表' },
  { value: 'tree', label: '树形' },
  { value: 'accordion', label: '手风琴' },
  { value: 'group', label: '分组' },
] as const;

const ACTIVE_STYLE_OPTIONS = [
  { value: 'soft', label: '柔和' },
  { value: 'indicator', label: '指示条' },
  { value: 'solid', label: '实色' },
  { value: 'outline', label: '描边' },
  { value: 'plain', label: '纯文字' },
  { value: 'pill', label: '胶囊' },
] as const;

const DENSITY_OPTIONS = [
  { value: 'compact', label: '紧凑' },
  { value: 'normal', label: '标准' },
  { value: 'comfortable', label: '舒适' },
] as const;

const BACKGROUND_OPTIONS = [
  { value: 'surface', label: '默认' },
  { value: 'subtle', label: '弱强调' },
  { value: 'transparent', label: '透明' },
  { value: 'brand', label: '品牌' },
  { value: 'glass', label: '玻璃' },
] as const;

const ICON_SCOPE_OPTIONS = [
  { value: 'all', label: '全部' },
  { value: 'parent', label: '仅父级' },
  { value: 'root', label: '仅一级' },
  { value: 'none', label: '隐藏' },
] as const;

const RADIUS_OPTIONS = ['none', 'sm', 'md', 'lg', 'xl', 'full'].map((value) => ({
  value,
  label: value.toUpperCase(),
}));

export function StyleSection({ api }: { api: NavigationDraftApi }) {
  const { resolved: c, visibility: v, update } = api;
  const tree = c.expanded.presentation.tree;
  const accordion = c.expanded.presentation.accordion;
  const group = c.expanded.presentation.group;

  return (
    <div className="pactor-appearance-stack">
      <SectionTitle title="各状态菜单展示" />
      <OptionGroup
        label="展开态展示"
        value={c.appearance.display}
        options={DISPLAY_OPTIONS}
        disabled={!v['appearance.display'].enabled}
        onChange={(value) => update(['appearance', 'display'], value)}
      />
      <OptionGroup
        label="图文排列"
        hint="展开态"
        value={c.appearance.direction}
        options={DIRECTION_OPTIONS}
        onChange={(value) => update(['appearance', 'direction'], value)}
      />
      <OptionGroup
        label="名称行数"
        value={String(c.appearance.labelLines)}
        options={[{ value: '1', label: '单行' }, { value: '2', label: '双行' }]}
        disabled={!v['appearance.labelLines'].enabled}
        onChange={(value) => update(['appearance', 'labelLines'], Number(value))}
      />
      <OptionGroup
        label="固定条展示"
        hint="仅轨式"
        value={c.rail.item.display}
        options={DISPLAY_OPTIONS}
        disabled={!v['rail.item'].enabled}
        onChange={(value) => update(['rail', 'item', 'display'], value)}
      />
      <OptionGroup
        label="固定条排列"
        value={c.rail.item.direction}
        options={DIRECTION_OPTIONS}
        disabled={!v['rail.item'].enabled}
        onChange={(value) => update(['rail', 'item', 'direction'], value)}
      />
      <OptionGroup
        label="收起展示"
        value={c.expanded.collapsed.item.display ?? 'icon'}
        options={DISPLAY_OPTIONS}
        disabled={!v['expanded.collapsed.item'].enabled}
        onChange={(value) => update(['expanded', 'collapsed', 'item', 'display'], value)}
      />
      <OptionGroup
        label="收起排列"
        value={c.expanded.collapsed.item.direction ?? 'vertical'}
        options={DIRECTION_OPTIONS}
        disabled={!v['expanded.collapsed.item'].enabled}
        onChange={(value) => update(['expanded', 'collapsed', 'item', 'direction'], value)}
      />
      <OptionGroup
        label="Tooltip"
        hint="收起态"
        value={c.expanded.collapsed.item.tooltip ?? 'auto'}
        options={[{ value: 'auto', label: '自动' }, { value: 'never', label: '关闭' }]}
        disabled={!v['expanded.collapsed.item'].enabled}
        onChange={(value) => update(['expanded', 'collapsed', 'item', 'tooltip'], value)}
      />
      <OptionGroup
        label="一级浮层展示"
        value={c.primaryPanel.item.display}
        options={DISPLAY_OPTIONS}
        disabled={!v.primaryPanel.enabled}
        onChange={(value) => update(['primaryPanel', 'item', 'display'], value)}
      />
      <OptionGroup
        label="一级浮层排列"
        value={c.primaryPanel.item.direction}
        options={DIRECTION_OPTIONS}
        disabled={!v.primaryPanel.enabled}
        onChange={(value) => update(['primaryPanel', 'item', 'direction'], value)}
      />
      <OptionGroup
        label="二级浮层展示"
        value={c.secondaryPanel.item.display}
        options={DISPLAY_OPTIONS}
        disabled={!v.secondaryPanel.enabled}
        onChange={(value) => update(['secondaryPanel', 'item', 'display'], value)}
      />
      <OptionGroup
        label="二级浮层排列"
        value={c.secondaryPanel.item.direction}
        options={DIRECTION_OPTIONS}
        disabled={!v.secondaryPanel.enabled}
        onChange={(value) => update(['secondaryPanel', 'item', 'direction'], value)}
      />

      <SectionTitle title="结构细节" hint={c.expanded.presentation.type} />
      <OptionGroup
        label="展开结构"
        value={c.expanded.presentation.type}
        options={STRUCTURE_OPTIONS}
        disabled={!v['expanded.presentation.type'].enabled}
        onChange={(value) => update(['expanded', 'presentation', 'type'], value)}
      />
      <OptionGroup
        label="默认展开"
        value={c.expanded.defaultExpanded}
        options={DEFAULT_EXPANDED_OPTIONS}
        disabled={!v['expanded.defaultExpanded'].enabled}
        onChange={(value) => update(['expanded', 'defaultExpanded'], value)}
      />
      <OptionGroup
        label="树形风格"
        value={tree.style}
        options={TREE_STYLE_OPTIONS}
        disabled={!v['expanded.presentation.tree'].enabled}
        onChange={(value) => update(['expanded', 'presentation', 'tree', 'style'], value)}
      />
      <OptionGroup
        label="缩进 / px"
        value={String(tree.indent)}
        options={INDENT_OPTIONS}
        disabled={!v['expanded.presentation.tree'].enabled}
        onChange={(value) => update(['expanded', 'presentation', 'tree', 'indent'], Number(value))}
      />
      <OptionGroup
        label="展开指示"
        value={tree.expandIcon}
        options={EXPAND_ICON_OPTIONS}
        disabled={!v['expanded.presentation.tree'].enabled}
        onChange={(value) => update(['expanded', 'presentation', 'tree', 'expandIcon'], value)}
      />
      <OptionGroup
        label="指示位置"
        value={tree.expandIconSide}
        options={[{ value: 'left', label: '左侧' }, { value: 'right', label: '右侧' }]}
        disabled={!v['expanded.presentation.tree'].enabled}
        onChange={(value) => update(['expanded', 'presentation', 'tree', 'expandIconSide'], value)}
      />
      <OptionGroup
        label="展开模式"
        value={tree.expandMode}
        options={EXPAND_MODE_OPTIONS}
        disabled={!v['expanded.presentation.tree'].enabled}
        onChange={(value) => update(['expanded', 'presentation', 'tree', 'expandMode'], value)}
      />
      <OptionGroup
        label="父节点行为"
        value={tree.parentAction}
        options={PARENT_ACTION_OPTIONS}
        disabled={!v['expanded.presentation.tree'].enabled}
        onChange={(value) => update(['expanded', 'presentation', 'tree', 'parentAction'], value)}
      />
      <OptionGroup
        label="展开模式"
        hint="手风琴"
        value={accordion.mode}
        options={ACCORDION_MODE_OPTIONS}
        disabled={!v['expanded.presentation.accordion'].enabled}
        onChange={(value) => update(['expanded', 'presentation', 'accordion', 'mode'], value)}
      />
      <OptionGroup
        label="手风琴风格"
        value={accordion.style}
        options={ACCORDION_STYLE_OPTIONS}
        disabled={!v['expanded.presentation.accordion'].enabled}
        onChange={(value) => update(['expanded', 'presentation', 'accordion', 'style'], value)}
      />
      <OptionGroup
        label="分组风格"
        value={group.style}
        options={GROUP_STYLE_OPTIONS}
        disabled={!v['expanded.presentation.group'].enabled}
        onChange={(value) => update(['expanded', 'presentation', 'group', 'style'], value)}
      />
      <OptionGroup
        label="允许分组折叠"
        value={group.collapsible ? 'on' : 'off'}
        options={[{ value: 'on', label: '开' }, { value: 'off', label: '关' }]}
        disabled={!v['expanded.presentation.group'].enabled}
        onChange={(value) => update(['expanded', 'presentation', 'group', 'collapsible'], value === 'on')}
      />

      <SectionTitle title="临时展开交互" hint="浮层" />
      <OptionGroup
        label="收起行为"
        value={c.interaction.behavior}
        options={BEHAVIOR_OPTIONS}
        onChange={(value) => update(['interaction', 'behavior'], value)}
      />
      <OptionGroup
        label="触发方式"
        value={c.interaction.trigger}
        options={TRIGGER_OPTIONS}
        onChange={(value) => update(['interaction', 'trigger'], value)}
      />
      <NumberField
        label="打开延迟"
        hint="悬停 → 浮层打开"
        value={c.interaction.openDelay}
        min={0}
        max={600}
        step={10}
        disabled={!v['interaction.openDelay'].enabled}
        onChange={(value) => update(['interaction', 'openDelay'], value)}
      />
      <NumberField
        label="关闭延迟"
        hint="离开 → 浮层关闭"
        value={c.interaction.closeDelay}
        min={0}
        max={900}
        step={10}
        disabled={!v['interaction.closeDelay'].enabled}
        onChange={(value) => update(['interaction', 'closeDelay'], value)}
      />
      <OptionGroup
        label="浮层宽度"
        hint="面板 size"
        value={sizeValue(c.interaction.overlay.size)}
        options={FOLLOW_SIZE_OPTIONS}
        onChange={(value) => update(['interaction', 'overlay', 'size'], parseSize(value))}
      />
      <OptionGroup
        label="选择后关闭浮层"
        value={c.interaction.closeOnSelect ? 'on' : 'off'}
        options={[{ value: 'on', label: '开' }, { value: 'off', label: '关' }]}
        disabled={!v['interaction.closeOnSelect'].enabled}
        onChange={(value) => update(['interaction', 'closeOnSelect'], value === 'on')}
      />
      <OptionGroup
        label="二级浮层形态"
        value={c.secondaryPanel.variant}
        options={SECONDARY_VARIANT_OPTIONS}
        disabled={!v.secondaryPanel.enabled}
        onChange={(value) => update(['secondaryPanel', 'variant'], value)}
      />
      <OptionGroup
        label="二级浮层结构"
        value={c.secondaryPanel.presentation}
        options={SECONDARY_PRESENTATION_OPTIONS}
        disabled={!v.secondaryPanel.enabled}
        onChange={(value) => update(['secondaryPanel', 'presentation'], value)}
      />

      <SectionTitle title="视觉" />
      <OptionGroup
        label="导航容器"
        value={c.appearance.background}
        options={BACKGROUND_OPTIONS}
        onChange={(value) => update(['appearance', 'background'], value)}
      />
      <OptionGroup
        label="密度"
        value={c.appearance.density}
        options={DENSITY_OPTIONS}
        onChange={(value) => update(['appearance', 'density'], value)}
      />
      <OptionGroup
        label="图标大小"
        hint="auto 跟随密度"
        value={sizeValue(c.appearance.iconSize)}
        options={FOLLOW_SIZE_OPTIONS}
        disabled={!v['appearance.iconSize'].enabled}
        onChange={(value) => update(['appearance', 'iconSize'], parseSize(value))}
      />
      <OptionGroup
        label="文字大小"
        hint="auto 跟随密度"
        value={sizeValue(c.appearance.fontSize)}
        options={FOLLOW_SIZE_OPTIONS}
        onChange={(value) => update(['appearance', 'fontSize'], parseSize(value))}
      />
      <OptionGroup
        label="选中样式"
        value={c.appearance.activeStyle}
        options={ACTIVE_STYLE_OPTIONS}
        onChange={(value) => update(['appearance', 'activeStyle'], value)}
      />
      <OptionGroup
        label="指示条位置"
        hint="选中样式为指示条时生效"
        value={c.appearance.indicatorSide}
        options={[{ value: 'left', label: '左侧' }, { value: 'right', label: '右侧' }]}
        disabled={!v['appearance.indicatorSide'].enabled}
        onChange={(value) => update(['appearance', 'indicatorSide'], value)}
      />
      <OptionGroup
        label="图标范围"
        value={c.appearance.iconScope}
        options={ICON_SCOPE_OPTIONS}
        onChange={(value) => update(['appearance', 'iconScope'], value)}
      />
      <OptionGroup
        label="菜单项圆角"
        value={c.appearance.itemRadius}
        options={RADIUS_OPTIONS}
        onChange={(value) => update(['appearance', 'itemRadius'], value)}
      />
    </div>
  );
}
