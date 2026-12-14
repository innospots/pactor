import {
  THEME_ATTR,
  THEME_REQUESTED_ATTR,
  THEME_STYLE_ATTR,
  applyTheme,
} from '@pactor-app/theme';

import { FONT_SCALE_FACTORS, TEXT_SCALE_TOKENS, resolveFontStack } from './fonts.js';
import type { AppearanceSettings, ColorMode, Density, FontScale } from './schema.js';

const TEXT_STYLE_ID = 'pactor-appearance-text';
const DARK_QUERY = '(prefers-color-scheme: dark)';
const DARK_ATTR = 'data-pactor-theme';
const SIZE_ATTR = 'data-pactor-size';

export interface ApplyAppearanceOptions {
  document?: Document;
  matchMedia?: (query: string) => MediaQueryList;
  /** 是否把皮肤写入 localStorage；默认 false（配置真相在后端） */
  persistTheme?: boolean;
}

let attachedQuery: MediaQueryList | undefined;
let attachedListener: ((event: MediaQueryListEvent) => void) | undefined;

function resolveDocument(options?: ApplyAppearanceOptions): Document | undefined {
  if (options?.document) return options.document;
  return typeof document === 'undefined' ? undefined : document;
}

function detachSystemListener(): void {
  if (attachedQuery && attachedListener) {
    attachedQuery.removeEventListener('change', attachedListener);
  }
  attachedQuery = undefined;
  attachedListener = undefined;
}

function setDark(doc: Document, dark: boolean): void {
  if (dark) doc.documentElement.setAttribute(DARK_ATTR, 'dark');
  else doc.documentElement.removeAttribute(DARK_ATTR);
}

function applyColorMode(doc: Document, mode: ColorMode, options: ApplyAppearanceOptions): void {
  detachSystemListener();
  if (mode !== 'system') {
    setDark(doc, mode === 'dark');
    return;
  }

  const mql =
    options.matchMedia?.(DARK_QUERY) ?? doc.defaultView?.matchMedia?.(DARK_QUERY) ?? undefined;
  if (!mql) {
    setDark(doc, false);
    return;
  }

  attachedQuery = mql;
  attachedListener = (event) => setDark(doc, event.matches);
  mql.addEventListener('change', attachedListener);
  setDark(doc, mql.matches);
}

function clearSkin(doc: Document): void {
  doc.querySelectorAll(`style[${THEME_STYLE_ATTR}]`).forEach((node) => node.remove());
  doc.querySelectorAll(`link[${THEME_ATTR}]`).forEach((node) => node.remove());
  doc.documentElement.removeAttribute(THEME_ATTR);
  doc.documentElement.removeAttribute(THEME_REQUESTED_ATTR);
}

async function applySkin(
  doc: Document,
  theme: AppearanceSettings['appearance']['theme'],
  options: ApplyAppearanceOptions,
): Promise<void> {
  if (!theme) {
    clearSkin(doc);
    return;
  }
  try {
    await applyTheme(theme, {
      document: doc,
      persist: options.persistTheme === true,
    });
  } catch {
    // 皮肤 chunk 加载失败：保持当前样式，不阻塞其它设置
  }
}

function applyDensity(doc: Document, density: Density): void {
  if (density === 'default') doc.documentElement.removeAttribute(SIZE_ATTR);
  else doc.documentElement.setAttribute(SIZE_ATTR, density);
}

function applyFontFamily(
  doc: Document,
  family: string,
  customFamily?: string,
): void {
  doc.documentElement.style.setProperty('--font-sans', resolveFontStack(family, customFamily));
}

function textScaleCss(scale: FontScale): string {
  const factor = FONT_SCALE_FACTORS[scale];
  return `:root{${TEXT_SCALE_TOKENS.map(
    (item) => `${item.token}:calc(${item.rem}rem * ${factor})`,
  ).join(';')}}`;
}

function applyFontScale(doc: Document, scale: FontScale): void {
  const existing = doc.getElementById(TEXT_STYLE_ID);
  if (FONT_SCALE_FACTORS[scale] === 1) {
    existing?.remove();
    return;
  }
  const style = (existing as HTMLStyleElement | null) ?? doc.createElement('style');
  style.id = TEXT_STYLE_ID;
  style.textContent = textScaleCss(scale);
  if (!existing) doc.head.append(style);
}

/** 把整份设置应用到页面。SSR 环境直接返回。 */
export function applyAppearanceSettings(
  settings: AppearanceSettings,
  options: ApplyAppearanceOptions = {},
): void {
  const doc = resolveDocument(options);
  if (!doc) return;

  applyColorMode(doc, settings.appearance.colorMode, options);
  void applySkin(doc, settings.appearance.theme, options);
  applyDensity(doc, settings.appearance.density);
  applyFontFamily(
    doc,
    settings.appearance.font.family,
    settings.appearance.font.customFamily,
  );
  applyFontScale(doc, settings.appearance.font.scale);
}

/** 清理本包写入的全部副作用（不影响宿主自己的样式）。 */
export function resetAppearanceSettings(options: ApplyAppearanceOptions = {}): void {
  const doc = resolveDocument(options);
  if (!doc) return;

  detachSystemListener();
  doc.documentElement.removeAttribute(DARK_ATTR);
  doc.documentElement.removeAttribute(SIZE_ATTR);
  doc.documentElement.style.removeProperty('--font-sans');
  doc.getElementById(TEXT_STYLE_ID)?.remove();
  clearSkin(doc);
}

function quoteJsSingle(value: string): string {
  return `'${value.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;
}

/** 首屏内联脚本：避免先渲染默认皮肤再跳变。 */
export function appearanceBootstrapScript(settings: AppearanceSettings): string {
  const { colorMode, theme, density, font } = settings.appearance;
  const stack = resolveFontStack(font.family, font.customFamily);
  const factor = FONT_SCALE_FACTORS[font.scale];

  const colorScript =
    colorMode === 'system'
      ? `if(window.matchMedia&&window.matchMedia('${DARK_QUERY}').matches){d.setAttribute('${DARK_ATTR}','dark')}`
      : colorMode === 'dark'
        ? `d.setAttribute('${DARK_ATTR}','dark')`
        : `d.removeAttribute('${DARK_ATTR}')`;

  const densityScript =
    density === 'default'
      ? `d.removeAttribute('${SIZE_ATTR}')`
      : `d.setAttribute('${SIZE_ATTR}','${density}')`;

  const scaleScript =
    factor === 1
      ? ''
      : `var s=document.createElement('style');s.id='${TEXT_STYLE_ID}';s.textContent=${JSON.stringify(
          textScaleCss(font.scale),
        )};document.head.appendChild(s);`;

  const themeScript = theme
    ? `d.setAttribute('${THEME_REQUESTED_ATTR}',${quoteJsSingle(theme)})`
    : `d.removeAttribute('${THEME_REQUESTED_ATTR}')`;

  return `(function(){var d=document.documentElement;${colorScript};${densityScript};d.style.setProperty('--font-sans',${JSON.stringify(
    stack,
  )});${scaleScript}${themeScript};})();`;
}
