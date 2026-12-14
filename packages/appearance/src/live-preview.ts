import type { AppearanceSettings } from './schema.js';

/** 实时预览事件：设置页每次改动广播一次，外壳据此重渲染导航 / 外观。 */
export const APPEARANCE_PREVIEW_EVENT = 'pactor:appearance-preview-change';

const PREVIEW_KEY = '__pactorAppearancePreview';

type PreviewWindow = Window & { [PREVIEW_KEY]?: AppearanceSettings | null };

function previewWindow(): PreviewWindow | undefined {
  if (typeof window === 'undefined') return undefined;
  return window as PreviewWindow;
}

/**
 * 发布草稿设置：保存前也让 shell 导航 / 外观实时跟随。
 * 传 null 表示结束预览，外壳回落到已保存的配置。
 */
export function publishAppearancePreview(settings: AppearanceSettings | null): void {
  const win = previewWindow();
  if (!win) return;
  win[PREVIEW_KEY] = settings;
  win.dispatchEvent(new Event(APPEARANCE_PREVIEW_EVENT));
}

export function readAppearancePreview(): AppearanceSettings | null {
  const win = previewWindow();
  return win?.[PREVIEW_KEY] ?? null;
}

export function subscribeAppearancePreview(listener: () => void): () => void {
  const win = previewWindow();
  if (!win) return () => {};
  win.addEventListener(APPEARANCE_PREVIEW_EVENT, listener);
  return () => win.removeEventListener(APPEARANCE_PREVIEW_EVENT, listener);
}
