'use client';

import type { NavigationAction } from '@pactor-app/ui/ui';
import { useEffect, useMemo, useRef, useState } from 'react';

import { applyAppearanceSettings } from '../apply.js';
import { publishAppearancePreview } from '../live-preview.js';
import { APPEARANCE_SETTINGS_EVENT, withNavigationDensity } from '../navigation-density.js';
import { normalizeAppearanceSettings } from '../normalize.js';
import { applyAppearancePreset } from '../presets.js';
import type { AppearanceSettings } from '../schema.js';
import { AppearanceSettings as AppearancePanel } from './AppearanceSettings.js';
import { NavigationSettings } from './NavigationSettings.js';

export interface AppearanceStudioProps {
  value?: AppearanceSettings;
  defaultValue?: AppearanceSettings;
  onChange?: (next: AppearanceSettings) => void;
  saveEndpoint?: string;
  onSave?: (settings: AppearanceSettings) => Promise<void>;
  availableActions?: Record<string, NavigationAction>;
  userMenu?: { enabled: boolean; onChange: (enabled: boolean) => void };
  className?: string;
}

type SaveState = 'idle' | 'saving' | 'saved' | 'error';
type StudioTab = 'appearance' | 'navigation';

export function AppearanceStudio({
  value,
  defaultValue,
  onChange,
  saveEndpoint,
  onSave,
  availableActions,
  userMenu,
  className,
}: AppearanceStudioProps) {
  const controlled = value !== undefined;
  const [internal, setInternal] = useState(() =>
    normalizeAppearanceSettings(value ?? defaultValue, { warn: false }).value,
  );
  const [tab, setTab] = useState<StudioTab>('appearance');
  const [saveState, setSaveState] = useState<SaveState>('idle');
  const dirtyRef = useRef(false);

  const incomingKey = useMemo(() => JSON.stringify(defaultValue ?? null), [defaultValue]);

  const draft = useMemo(
    () => (controlled ? normalizeAppearanceSettings(value, { warn: false }).value : internal),
    [controlled, value, internal],
  );

  // 布局密度同时决定导航行距：导航配置里的 density 始终由外观密度派生，
  // 面板不再重复暴露一份，避免两处值打架。
  const document: AppearanceSettings = useMemo(() => withNavigationDensity(draft), [draft]);

  // 数据源晚到：用户尚未编辑时同步初值
  useEffect(() => {
    if (controlled || dirtyRef.current) return;
    if (defaultValue === undefined) return;
    setInternal(normalizeAppearanceSettings(defaultValue, { warn: false }).value);
  }, [incomingKey, controlled, defaultValue]);

  // 外观改动即时应用到页面，并广播草稿给外壳（导航实时预览，不需要先保存）
  useEffect(() => {
    applyAppearanceSettings(document);
    publishAppearancePreview(document);
  }, [document]);

  // 离开设置页：结束预览，外壳回落到已保存的配置
  useEffect(() => () => publishAppearancePreview(null), []);

  function commit(next: AppearanceSettings) {
    dirtyRef.current = true;
    if (!controlled) setInternal(next);
    onChange?.(next);
    setSaveState('idle');
  }

  async function handleSave() {
    setSaveState('saving');
    try {
      if (onSave) {
        await onSave(document);
      } else if (saveEndpoint) {
        const response = await fetch(saveEndpoint, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(document),
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
      }
      setSaveState('saved');
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event(APPEARANCE_SETTINGS_EVENT));
      }
    } catch {
      setSaveState('error');
    }
  }

  return (
    <div className={`pactor-appearance ${className ?? ''}`.trim()}>
      <div className="pactor-appearance-page">
          <header className="pactor-appearance-head">
            <div>
              <h1 className="pactor-appearance-title">外观设置</h1>
              <p className="pactor-appearance-subtitle">
                颜色、主题、字体与导航形态；改动即时作用于左侧导航。
              </p>
            </div>
            <button
              type="button"
              className="pactor-appearance-save"
              disabled={saveState === 'saving'}
              onClick={() => void handleSave()}
            >
              {saveState === 'saving' ? '保存中…' : '保存'}
            </button>
          </header>

          <div className="pactor-appearance-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'appearance'}
              className="pactor-appearance-tab"
              onClick={() => setTab('appearance')}
            >
              外观
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'navigation'}
              className="pactor-appearance-tab"
              onClick={() => setTab('navigation')}
            >
              导航
            </button>
          </div>

          <div className="pactor-appearance-panel">
            {tab === 'appearance' ? (
              <AppearancePanel
                value={document.appearance}
                presetId={document.meta?.presetId}
                onPresetSelect={(presetId) => commit(applyAppearancePreset(document, presetId))}
                onChange={(appearance) =>
                  commit({
                    ...document,
                    appearance,
                    meta: { ...document.meta, presetId: 'custom' },
                  })
                }
              />
            ) : (
              <NavigationSettings
                value={document.navigation}
                presetId={document.meta?.presetId}
                availableActions={availableActions}
                userMenu={userMenu}
                onChange={(next) =>
                  commit({
                    ...document,
                    navigation: next,
                    meta: { ...document.meta, presetId: 'custom' },
                  })
                }
                onSettingsChange={(next) =>
                  commit({ ...document, navigation: next.navigation, meta: next.meta })
                }
              />
            )}
          </div>

          <footer className="pactor-appearance-footer">
            <span
              className="pactor-appearance-status"
              data-state={saveState === 'error' ? 'error' : undefined}
            >
              {saveState === 'saved'
                ? '已保存'
                : saveState === 'error'
                  ? '保存失败'
                  : '改动即时生效，保存后持久化'}
            </span>
          </footer>
      </div>
    </div>
  );
}
