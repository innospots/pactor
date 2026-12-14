'use client';

import type { NavigationAction, NavigationItem } from '@pactor-app/ui/ui';
import { useEffect, useMemo, useRef, useState } from 'react';

import { applyAppearanceSettings } from '../apply.js';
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
  previewItems?: readonly NavigationItem[];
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
  previewItems,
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

  // 数据源晚到：用户尚未编辑时同步初值
  useEffect(() => {
    if (controlled || dirtyRef.current) return;
    if (defaultValue === undefined) return;
    setInternal(normalizeAppearanceSettings(defaultValue, { warn: false }).value);
  }, [incomingKey, controlled, defaultValue]);

  // 外观改动即时应用到页面
  useEffect(() => {
    applyAppearanceSettings(draft);
  }, [draft]);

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
        await onSave(draft);
      } else if (saveEndpoint) {
        const response = await fetch(saveEndpoint, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(draft),
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
      }
      setSaveState('saved');
    } catch {
      setSaveState('error');
    }
  }

  return (
    <div className={`pactor-appearance ${className ?? ''}`.trim()}>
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

      {tab === 'appearance' ? (
        <div className="pactor-appearance-panel">
          <AppearancePanel
            value={draft.appearance}
            presetId={draft.meta?.presetId}
            onPresetSelect={(presetId) => commit(applyAppearancePreset(draft, presetId))}
            onChange={(appearance) =>
              commit({ ...draft, appearance, meta: { ...draft.meta, presetId: 'custom' } })
            }
          />
        </div>
      ) : (
        <NavigationSettings
          value={draft.navigation}
          presetId={draft.meta?.presetId}
          previewItems={previewItems}
          availableActions={availableActions}
          userMenu={userMenu}
          onChange={(navigation) =>
            commit({ ...draft, navigation, meta: { ...draft.meta, presetId: 'custom' } })
          }
          onSettingsChange={(next) => commit({ ...draft, navigation: next.navigation, meta: next.meta })}
        />
      )}

      <div className="pactor-appearance-footer">
        <span
          className="pactor-appearance-status"
          data-state={saveState === 'error' ? 'error' : undefined}
        >
          {saveState === 'saving'
            ? '保存中…'
            : saveState === 'saved'
              ? '已保存'
              : saveState === 'error'
                ? '保存失败'
                : '改动仅在本页生效，保存后持久化'}
        </span>
        <button
          type="button"
          className="pactor-appearance-save"
          disabled={saveState === 'saving'}
          onClick={() => void handleSave()}
        >
          保存
        </button>
      </div>
    </div>
  );
}
