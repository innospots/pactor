'use client';

import { OptionGroup, SectionTitle } from '../controls.js';
import type { NavigationDraftApi } from './shared.js';

const DISPLAY_OPTIONS = [
  { value: 'icon', label: '仅图标' },
  { value: 'icon-label', label: '图标+文字' },
  { value: 'label', label: '仅文字' },
] as const;

const DIRECTION_OPTIONS = [
  { value: 'horizontal', label: '左右' },
  { value: 'vertical', label: '上下' },
] as const;

const ACTIVE_STYLE_OPTIONS = [
  { value: 'soft', label: '柔和' },
  { value: 'indicator', label: '指示条' },
  { value: 'solid', label: '实色' },
  { value: 'outline', label: '描边' },
  { value: 'plain', label: '纯文字' },
] as const;

const BACKGROUND_OPTIONS = [
  { value: 'surface', label: '默认' },
  { value: 'subtle', label: '弱强调' },
  { value: 'transparent', label: '透明' },
  { value: 'brand', label: '品牌' },
  { value: 'glass', label: '玻璃' },
] as const;

export function StyleSection({ api }: { api: NavigationDraftApi }) {
  const { resolved: c, update } = api;
  const rail = c.layout === 'rail';
  const display = rail ? c.rail.item.display : c.appearance.display;
  const direction = rail ? c.rail.item.direction : c.appearance.direction;

  function setDisplay(value: 'icon' | 'icon-label' | 'label') {
    update(rail ? ['rail', 'item', 'display'] : ['appearance', 'display'], value);
  }

  function setDirection(value: 'horizontal' | 'vertical') {
    update(rail ? ['rail', 'item', 'direction'] : ['appearance', 'direction'], value);
  }

  return (
    <div className="pactor-appearance-stack">
      <SectionTitle title="菜单展示" />
      <OptionGroup
        label="菜单项"
        value={display}
        options={DISPLAY_OPTIONS}
        onChange={setDisplay}
      />
      <OptionGroup
        label="图文排列"
        value={direction}
        options={DIRECTION_OPTIONS}
        disabled={display !== 'icon-label'}
        onChange={setDirection}
      />

      <SectionTitle title="视觉" />
      <OptionGroup
        label="选中样式"
        value={c.appearance.activeStyle}
        options={ACTIVE_STYLE_OPTIONS}
        onChange={(value) => update(['appearance', 'activeStyle'], value)}
      />
      <OptionGroup
        label="容器背景"
        value={c.appearance.background}
        options={BACKGROUND_OPTIONS}
        onChange={(value) => update(['appearance', 'background'], value)}
      />
    </div>
  );
}
