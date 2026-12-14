'use client';

import {
  normalizeNavigationConfig,
  type NavigationAction,
  type NavigationConfig,
} from '@pactor-app/ui/ui';
import { useMemo, useState } from 'react';

import { resolveNavigationVisibility } from '../visibility.js';
import { LayoutSection } from './navigation/LayoutSection.js';
import { ModeCards } from './navigation/ModeCards.js';
import { StyleSection } from './navigation/StyleSection.js';
import { setIn, type NavigationTab } from './navigation/shared.js';

const TABS: ReadonlyArray<{ id: NavigationTab; label: string }> = [
  { id: 'layout', label: '布局' },
  { id: 'style', label: '样式' },
];

export interface NavigationSettingsProps {
  value?: NavigationConfig;
  defaultValue?: NavigationConfig;
  onChange?: (next: NavigationConfig) => void;
  availableActions?: Record<string, NavigationAction>;
  userMenu?: { enabled: boolean; onChange: (enabled: boolean) => void };
  className?: string;
}

/**
 * 导航设置：先选形态（展开 / 轨式 / Dock），再在该形态下选样式预设与具体设置。
 * 只暴露高频项，配置直接驱动页面上的 Navigation，不做单独预览。
 */
export function NavigationSettings({
  value,
  defaultValue,
  onChange,
  availableActions,
  userMenu,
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

  const api = { config, resolved, visibility, update, availableActions, userMenu };

  return (
    <div className={`pactor-appearance ${className ?? ''}`.trim()}>
      <ModeCards api={api} />

      <div className="pactor-appearance-stack">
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
      </div>
    </div>
  );
}
