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
  /** 当前设置文档（DSL：`${data.appearance}`，由 dataSource 注入） */
  value?: Partial<AppearanceSettings>;
  /** value 缺失时的兜底文档（新建设置页 / React 复用） */
  initialValue?: Partial<AppearanceSettings>;
  /** 编辑中回传草稿（可用于 setState 暂存） */
  onChange?: (next: AppearanceSettings) => void;
  /** 保存端点；模块装配会按 apiPrefixes 改写成 /api/modules/<id>/... */
  endpoint?: string;
  /** 自定义保存实现，优先于 endpoint；reject 视为失败 */
  onSave?: (settings: AppearanceSettings) => Promise<void>;
  /** 保存成功（DSL events.onSaved，通常接 reload dataSource） */
  onSaved?: (settings: AppearanceSettings) => void;
  /** 保存失败（DSL events.onError） */
  onError?: (error: unknown) => void;
  /** 区域 tab 可引用的动作资源 */
  availableActions?: Record<string, NavigationAction>;
  /** 可选：账户菜单显隐（宿主未提供时隐藏该项） */
  userMenu?: { enabled: boolean; onChange: (enabled: boolean) => void };
  className?: string;
}

type SaveState = 'idle' | 'saving' | 'saved' | 'error';
type StudioTab = 'appearance' | 'navigation';

export function AppearanceStudio({
  value,
  initialValue,
  onChange,
  endpoint,
  onSave,
  onSaved,
  onError,
  availableActions,
  userMenu,
  className,
}: AppearanceStudioProps) {
  const [internal, setInternal] = useState(() =>
    normalizeAppearanceSettings(value ?? initialValue, { warn: false }).value,
  );
  const [tab, setTab] = useState<StudioTab>('appearance');
  const [saveState, setSaveState] = useState<SaveState>('idle');
  const dirtyRef = useRef(false);

  const incomingKey = useMemo(() => JSON.stringify(value ?? null), [value]);

  // 数据源变化（首次加载 / 保存后 reload）时，若用户没有未保存改动就采用新值
  useEffect(() => {
    if (value === undefined) return;
    const next = normalizeAppearanceSettings(value, { warn: false }).value;
    setInternal((current) => (dirtyRef.current ? current : next));
  }, [incomingKey, value]);

  const draft = internal;

  // 布局密度同时决定导航行距：导航配置里的 density 始终由外观密度派生，
  // 面板不再重复暴露一份，避免两处值打架。
  const document: AppearanceSettings = useMemo(() => withNavigationDensity(draft), [draft]);

  // 外观改动即时应用到页面，并广播草稿给外壳（导航实时预览，不需要先保存）
  useEffect(() => {
    applyAppearanceSettings(document);
    publishAppearancePreview(document);
  }, [document]);

  // 离开设置页：结束预览，外壳回落到已保存的配置
  useEffect(() => () => publishAppearancePreview(null), []);

  function commit(next: AppearanceSettings) {
    dirtyRef.current = true;
    setInternal(next);
    onChange?.(next);
    setSaveState('idle');
  }

  async function handleSave() {
    setSaveState('saving');
    try {
      if (onSave) {
        await onSave(document);
      } else if (endpoint) {
        const response = await fetch(endpoint, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(document),
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
      }
      setSaveState('saved');
      dirtyRef.current = false;
      onSaved?.(document);
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event(APPEARANCE_SETTINGS_EVENT));
      }
    } catch (error) {
      setSaveState('error');
      onError?.(error);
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
                availableActions={availableActions}
                userMenu={userMenu}
                onChange={(next) =>
                  commit({
                    ...document,
                    navigation: next,
                    meta: { ...document.meta, presetId: 'custom' },
                  })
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
