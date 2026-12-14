'use client';

import { OptionGroup, SectionTitle } from '../controls.js';
import type { NavigationDraftApi } from './shared.js';

const COLLAPSE_CONTROL_OPTIONS = [
  { value: 'header', label: '顶部' },
  { value: 'footer', label: '底部' },
  { value: 'edge', label: '边缘' },
  { value: 'external', label: '外部' },
] as const;

export function RegionsSection({ api }: { api: NavigationDraftApi }) {
  const { resolved: c, visibility: v, update, userMenu } = api;
  const expanded = c.layout === 'expanded';

  return (
    <div className="pactor-appearance-stack">
      <SectionTitle title="折叠控制" hint="仅展开式" />
      <OptionGroup
        label="控制位置"
        value={c.expanded.collapse.control.position}
        options={COLLAPSE_CONTROL_OPTIONS}
        disabled={!expanded || !v['expanded.collapse.control'].enabled}
        onChange={(value) => update(['expanded', 'collapse', 'control', 'position'], value)}
      />

      {userMenu ? (
        <>
          <SectionTitle title="账户菜单" hint="底栏贴底" />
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
