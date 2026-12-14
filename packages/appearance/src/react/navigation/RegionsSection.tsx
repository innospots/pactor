'use client';

import type {
  NavigationRegionItemDisplay,
  NavigationRegionNode,
} from '@pactor-app/ui/ui';
import { useState } from 'react';

import { OptionGroup, SectionTitle } from '../controls.js';
import type { NavigationDraftApi } from './shared.js';

const DISPLAY_OPTIONS = [
  { value: 'icon', label: '仅图标' },
  { value: 'icon-label', label: '图标+文字' },
  { value: 'label', label: '仅文字' },
  { value: 'avatar', label: '头像' },
  { value: 'name', label: '姓名' },
  { value: 'full', label: '头像+姓名' },
] as const;

const RESERVED_REFS = [
  { value: 'brand', label: '品牌区' },
  { value: 'content', label: '自定义内容' },
  { value: 'collapse', label: '折叠控制' },
];

function readNodes(nodes: NavigationRegionNode[] | undefined): NavigationRegionNode[] {
  return nodes && nodes.length > 0 ? nodes : [{ ref: 'brand' }, { ref: 'collapse' }];
}

export function RegionsSection({ api }: { api: NavigationDraftApi }) {
  const { resolved: c, update, availableActions } = api;
  const [region, setRegion] = useState<'header' | 'footer'>('header');
  const expanded = readNodes(c.regions[region]?.expanded);
  const collapsed = readNodes(c.regions[region]?.collapsed);

  const refOptions = [
    ...RESERVED_REFS,
    ...Object.entries(availableActions ?? {}).map(([id, action]) => ({
      value: id,
      label: action.label ?? action.labelKey ?? id,
    })),
  ];

  function writeNodes(nodes: NavigationRegionNode[], state: 'expanded' | 'collapsed') {
    update(['regions', region, state], nodes);
  }

  function renderList(nodes: NavigationRegionNode[], state: 'expanded' | 'collapsed') {
    return (
      <div className="pactor-appearance-stack">
        {nodes.map((node, index) => {
          const refNode = 'ref' in node ? node : undefined;
          const divider = 'divider' in node;
          return (
            <div key={`${state}-${index}`} className="pactor-appearance-row">
              <select
                className="pactor-appearance-input"
                aria-label={`${state} 第 ${index + 1} 项`}
                value={divider ? 'divider' : (refNode?.ref ?? 'brand')}
                onChange={(event) => {
                  const value = event.target.value;
                  const next = [...nodes];
                  next[index] =
                    value === 'divider'
                      ? { divider: true }
                      : { ref: value, display: refNode?.display ?? 'icon' };
                  writeNodes(next, state);
                }}
              >
                {refOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
                <option value="divider">分隔线</option>
              </select>
              <button
                type="button"
                className="pactor-appearance-option"
                aria-label={`${state} 上移第 ${index + 1} 项`}
                disabled={index === 0}
                onClick={() => {
                  const next = [...nodes];
                  const [item] = next.splice(index, 1);
                  if (item) next.splice(index - 1, 0, item);
                  writeNodes(next, state);
                }}
              >
                ↑
              </button>
              <button
                type="button"
                className="pactor-appearance-option"
                aria-label={`${state} 下移第 ${index + 1} 项`}
                disabled={index === nodes.length - 1}
                onClick={() => {
                  const next = [...nodes];
                  const [item] = next.splice(index, 1);
                  if (item) next.splice(index + 1, 0, item);
                  writeNodes(next, state);
                }}
              >
                ↓
              </button>
              <button
                type="button"
                className="pactor-appearance-option"
                aria-label={`${state} 删除第 ${index + 1} 项`}
                onClick={() => writeNodes(nodes.filter((_, i) => i !== index), state)}
              >
                ×
              </button>
              {refNode ? (
                <select
                  className="pactor-appearance-input"
                  aria-label={`${state} 第 ${index + 1} 项展示`}
                  value={refNode.display ?? 'icon'}
                  onChange={(event) => {
                    const next = [...nodes];
                    next[index] = { ...refNode, display: event.target.value as NavigationRegionItemDisplay };
                    writeNodes(next, state);
                  }}
                >
                  {DISPLAY_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              ) : null}
            </div>
          );
        })}
        <button
          type="button"
          className="pactor-appearance-option"
          onClick={() => writeNodes([...nodes, { ref: 'content' }], state)}
        >
          + 添加条目
        </button>
      </div>
    );
  }

  return (
    <div className="pactor-appearance-stack">
      <SectionTitle title="固定区域" hint={region === 'header' ? 'Header' : 'Footer'} />
      <OptionGroup
        label="区域"
        value={region}
        options={[
          { value: 'header', label: 'Header' },
          { value: 'footer', label: 'Footer' },
        ]}
        onChange={(value) => setRegion(value === 'footer' ? 'footer' : 'header')}
      />
      <SectionTitle title="展开态排列" />
      {renderList(expanded, 'expanded')}
      <SectionTitle title="收起态 / 轨式排列" />
      {renderList(collapsed, 'collapsed')}
      {api.userMenu ? (
        <>
          <SectionTitle title="账户菜单" hint="Footer 贴底" />
          <OptionGroup
            label="账户菜单"
            value={api.userMenu.enabled ? 'on' : 'off'}
            options={[{ value: 'on', label: '显示' }, { value: 'off', label: '隐藏' }]}
            onChange={(value) => api.userMenu?.onChange(value === 'on')}
          />
        </>
      ) : null}
      <SectionTitle title="页面级导航" />
      <OptionGroup
        label="位置"
        value={c.pageNavigation.position}
        options={[
          { value: 'none', label: '无' },
          { value: 'sidebar', label: '左侧侧栏' },
          { value: 'top', label: '顶部横向' },
        ]}
        onChange={(value) => update(['pageNavigation', 'position'], value)}
      />
      <OptionGroup
        label="允许收起"
        value={c.pageNavigation.collapsible ? 'on' : 'off'}
        options={[{ value: 'on', label: '开' }, { value: 'off', label: '关' }]}
        onChange={(value) => update(['pageNavigation', 'collapsible'], value === 'on')}
      />
    </div>
  );
}
