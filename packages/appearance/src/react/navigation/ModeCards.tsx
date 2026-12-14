'use client';

import { SectionTitle } from '../controls.js';
import {
  applyNavigationMode,
  readNavigationMode,
  type NavigationDraftApi,
  type NavigationMode,
} from './shared.js';

const MODES: ReadonlyArray<{ value: NavigationMode; label: string; hint: string }> = [
  { value: 'expanded', label: '展开式', hint: '完整面板，可收起' },
  { value: 'rail', label: '轨式', hint: '全高图标轨' },
  { value: 'dock', label: 'Dock', hint: '悬浮工具条' },
];

/** 顶层形态选择：展开式 / 轨式（全高）/ Dock。 */
export function ModeCards({ api }: { api: NavigationDraftApi }) {
  const { config, update } = api;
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
              update([], applyNavigationMode(config, item.value));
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
    </div>
  );
}
