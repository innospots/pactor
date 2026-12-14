# 外观与导航设置（Appearance Settings）实现计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 新建 `@pactor-app/appearance` 包，交付统一 JSON 设置契约、外观面板、带内建预览的导航面板、可替换存储的服务端 handler，并在 general-app 落一个可运行的演示页。

**Architecture:** 根入口保持框架无关（schema / 归一化 / 预设 / 可见性 / apply），React 组件走 `./react` 子入口，服务端走 `./server`。导航配置直接复用 `@pactor-app/ui/ui` 的 `NavigationConfig` 与 `normalizeNavigationConfig`，不新造模型；面板通过 `resolveNavigationVisibility` 决定每项的可用性；预览用 `NavigationProvider + NavigationRoot` 渲染，避开 DSL Renderer 上下文依赖。

**Tech Stack:** TypeScript、React 19、tsup、Vitest + jsdom + @testing-library/react、`@pactor-app/theme`、`@pactor-app/ui`。

**Spec:** `docs/superpowers/specs/2026-12-14-appearance-settings-design.md`

---

## 文件结构

```
packages/appearance/
├── package.json
├── tsconfig.json
├── tsup.config.ts
├── src/
│   ├── index.ts                    根入口（无 React）
│   ├── schema.ts                   类型与枚举常量
│   ├── defaults.ts                 默认值
│   ├── normalize.ts                归一化 + 单次告警
│   ├── fonts.ts                    字体族映射与字号倍率
│   ├── apply.ts                    DOM 应用 / 重置 / SSR 引导脚本
│   ├── presets.ts                  外观 4 套 + 导航 9 套 + custom
│   ├── visibility.ts               依赖矩阵
│   ├── styles.css                  面板与预览样式
│   ├── react/
│   │   ├── index.ts
│   │   ├── context.tsx             AppearanceProvider
│   │   ├── controls.tsx            OptionGroup / NumberField / TextField / SectionTitle
│   │   ├── AppearanceSettings.tsx  外观面板
│   │   ├── preview.tsx             NavigationPreview
│   │   ├── navigation/
│   │   │   ├── shared.ts           setIn / draft api 类型
│   │   │   ├── LayoutSection.tsx
│   │   │   ├── StyleSection.tsx
│   │   │   └── RegionsSection.tsx
│   │   ├── NavigationSettings.tsx  tab + 预设 + 组合三个 section
│   │   └── AppearanceStudio.tsx    外观 + 导航 + 预览 + 保存
│   └── server/
│       ├── index.ts
│       ├── handler.ts
│       └── stores.ts
└── tests/
    ├── normalize.test.ts
    ├── apply.test.ts
    ├── presets.test.ts
    ├── visibility.test.ts
    ├── server.test.ts
    ├── provider.test.tsx
    ├── appearance-settings.test.tsx
    ├── preview.test.tsx
    ├── navigation-settings.test.tsx
    └── studio.test.tsx
```

---

### Task 1: 脚手架

**Files:**
- Create: `packages/appearance/package.json`
- Create: `packages/appearance/tsconfig.json`
- Create: `packages/appearance/tsup.config.ts`
- Create: `packages/appearance/src/index.ts`
- Create: `packages/appearance/src/styles.css`
- Create: `packages/appearance/tests/smoke.test.ts`

- [ ] **Step 1: 写 package.json**

```json
{
  "name": "@pactor-app/appearance",
  "version": "0.1.0",
  "description": "Pactor appearance & navigation settings: single JSON document, presets, dependency-aware panels and a framework-agnostic save endpoint",
  "keywords": ["pactor", "appearance", "theme", "navigation", "settings", "react"],
  "license": "MIT",
  "repository": {
    "type": "git",
    "url": "git+https://github.com/innospots/pactor.git",
    "directory": "packages/appearance"
  },
  "homepage": "https://github.com/innospots/pactor/tree/main/packages/appearance",
  "bugs": { "url": "https://github.com/innospots/pactor/issues" },
  "type": "module",
  "main": "./dist/index.cjs",
  "module": "./dist/index.js",
  "types": "./dist/index.d.ts",
  "exports": {
    ".": {
      "import": { "types": "./dist/index.d.ts", "default": "./dist/index.js" },
      "require": { "types": "./dist/index.d.cts", "default": "./dist/index.cjs" }
    },
    "./react": {
      "import": { "types": "./dist/react/index.d.ts", "default": "./dist/react/index.js" },
      "require": { "types": "./dist/react/index.d.cts", "default": "./dist/react/index.cjs" }
    },
    "./server": {
      "import": { "types": "./dist/server/index.d.ts", "default": "./dist/server/index.js" },
      "require": { "types": "./dist/server/index.d.cts", "default": "./dist/server/index.cjs" }
    },
    "./styles.css": "./src/styles.css"
  },
  "sideEffects": ["./src/styles.css"],
  "engines": { "node": ">=18" },
  "files": ["dist", "src/styles.css"],
  "scripts": {
    "build": "tsup",
    "test": "vitest run",
    "typecheck": "tsc --noEmit"
  },
  "publishConfig": { "access": "public" },
  "dependencies": {
    "@pactor-app/theme": "workspace:*",
    "@pactor-app/ui": "workspace:*"
  },
  "peerDependencies": {
    "react": ">=18",
    "react-dom": ">=18"
  },
  "devDependencies": {
    "@testing-library/dom": "^10.4.1",
    "@testing-library/react": "^16.3.2",
    "@testing-library/user-event": "^14.6.1",
    "@types/react": "^19.2.18",
    "@types/react-dom": "^19.2.4",
    "jsdom": "^30.0.1",
    "react": "^19.2.8",
    "react-dom": "^19.2.8",
    "tsup": "^8.3.5",
    "typescript": "^5.9.3",
    "vitest": "^3.2.4"
  }
}
```

- [ ] **Step 2: 写 tsconfig 与 tsup 配置**

`packages/appearance/tsconfig.json`：

```json
{
  "extends": "../../tsconfig.base.json",
  "compilerOptions": {
    "lib": ["ES2020", "DOM", "DOM.Iterable"],
    "jsx": "react-jsx"
  },
  "include": ["src", "tests", "tsup.config.ts"]
}
```

`packages/appearance/tsup.config.ts`：

```ts
import { defineConfig } from 'tsup';

export default defineConfig({
  entry: {
    index: 'src/index.ts',
    'react/index': 'src/react/index.ts',
    'server/index': 'src/server/index.ts',
  },
  format: ['esm', 'cjs'],
  dts: true,
  clean: true,
  external: ['react', 'react-dom', '@pactor-app/ui', '@pactor-app/theme'],
});
```

- [ ] **Step 3: 写占位入口、样式与冒烟测试**

`packages/appearance/src/index.ts`：

```ts
/** 外观与导航设置：框架无关入口（schema / 预设 / apply / 可见性）。 */
export {};
```

`packages/appearance/src/styles.css`：

```css
.pactor-appearance-stack {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
```

`packages/appearance/tests/smoke.test.ts`：

```ts
import { describe, expect, it } from 'vitest';

describe('@pactor-app/appearance', () => {
  it('exposes a module entry', () => {
    expect(true).toBe(true);
  });
});
```

- [ ] **Step 4: 安装依赖并验证构建链路**

```bash
cd /Users/yxy/works/innospots-gen/pactor
pnpm install
pnpm --filter @pactor-app/appearance test
pnpm --filter @pactor-app/appearance build
```

Expected: 测试 1 passed；`packages/appearance/dist/index.js`、`dist/react/index.js`、`dist/server/index.js` 生成。

- [ ] **Step 5: 提交**

```bash
git add packages/appearance
git commit -m "chore(appearance): scaffold @pactor-app/appearance package"
```

---

### Task 2: Schema、默认值与归一化

**Files:**
- Create: `packages/appearance/src/schema.ts`
- Create: `packages/appearance/src/defaults.ts`
- Create: `packages/appearance/src/normalize.ts`
- Modify: `packages/appearance/src/index.ts`
- Test: `packages/appearance/tests/normalize.test.ts`

- [ ] **Step 1: 写失败测试**

`packages/appearance/tests/normalize.test.ts`：

```ts
import { describe, expect, it, vi } from 'vitest';

import { DEFAULT_APPEARANCE_SETTINGS } from '../src/defaults.js';
import { normalizeAppearanceSettings } from '../src/normalize.js';

describe('normalizeAppearanceSettings', () => {
  it('returns defaults for empty input', () => {
    const { value } = normalizeAppearanceSettings(undefined);
    expect(value).toEqual(DEFAULT_APPEARANCE_SETTINGS);
  });

  it('falls back invalid enums and reports once', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { value, warnings } = normalizeAppearanceSettings({
      appearance: { colorMode: 'blue', density: 'huge', theme: 'nope' },
    });
    expect(value.appearance.colorMode).toBe('system');
    expect(value.appearance.density).toBe('default');
    expect(value.appearance.theme).toBeNull();
    expect(warnings).toHaveLength(3);
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });

  it('keeps a known theme, custom font and preset id', () => {
    const { value } = normalizeAppearanceSettings({
      schemaVersion: 1,
      appearance: {
        colorMode: 'dark',
        theme: 'qing-hui',
        density: 'compact',
        font: { family: 'custom', customFamily: '  Inter, sans-serif  ', scale: 'comfortable' },
      },
      navigation: { layout: 'rail' },
      meta: { presetId: 'a3-focus' },
    });
    expect(value.appearance.theme).toBe('qing-hui');
    expect(value.appearance.font).toEqual({
      family: 'custom',
      customFamily: 'Inter, sans-serif',
      scale: 'comfortable',
    });
    expect(value.navigation).toEqual({ layout: 'rail' });
    expect(value.meta?.presetId).toBe('a3-focus');
  });
});
```

- [ ] **Step 2: 运行测试确认失败**

```bash
pnpm --filter @pactor-app/appearance test -- normalize
```

Expected: FAIL，提示找不到 `defaults.js` / `normalize.js`。

- [ ] **Step 3: 写 schema.ts 与 defaults.ts**

`packages/appearance/src/schema.ts`：

```ts
import type { ThemeName } from '@pactor-app/theme';
import type { NavigationConfig } from '@pactor-app/ui/ui';

export type ColorMode = 'light' | 'dark' | 'system';
export type Density = 'compact' | 'default' | 'comfortable';
export type FontFamilyId = 'system' | 'pingfang' | 'source-han' | 'misans' | 'custom';
export type FontScale = 'compact' | 'default' | 'comfortable';

export interface AppearanceFontSettings {
  family: FontFamilyId;
  /** family='custom' 时生效 */
  customFamily?: string;
  scale: FontScale;
}

export interface AppearanceSection {
  colorMode: ColorMode;
  /** null = 宿主基础皮肤 */
  theme: ThemeName | null;
  density: Density;
  font: AppearanceFontSettings;
}

export interface AppearanceSettings {
  schemaVersion: 1;
  appearance: AppearanceSection;
  /** 直接复用 ui 的导航配置模型 */
  navigation: NavigationConfig;
  /** presetId 仅作展示线索，不参与生效计算 */
  meta?: { presetId?: string };
}

export const SETTINGS_SCHEMA_VERSION = 1 as const;

export const COLOR_MODES: readonly ColorMode[] = ['light', 'dark', 'system'];
export const DENSITIES: readonly Density[] = ['compact', 'default', 'comfortable'];
export const FONT_FAMILY_IDS: readonly FontFamilyId[] = [
  'system',
  'pingfang',
  'source-han',
  'misans',
  'custom',
];
export const FONT_SCALES: readonly FontScale[] = ['compact', 'default', 'comfortable'];
```

`packages/appearance/src/defaults.ts`：

```ts
import type { AppearanceSection, AppearanceSettings } from './schema.js';

export const DEFAULT_APPEARANCE: AppearanceSection = {
  colorMode: 'system',
  theme: null,
  density: 'default',
  font: { family: 'system', scale: 'default' },
};

export const DEFAULT_APPEARANCE_SETTINGS: AppearanceSettings = {
  schemaVersion: 1,
  appearance: DEFAULT_APPEARANCE,
  navigation: {},
};
```

- [ ] **Step 4: 写 normalize.ts**

`packages/appearance/src/normalize.ts`：

```ts
import { isThemeName } from '@pactor-app/theme';
import type { NavigationConfig } from '@pactor-app/ui/ui';

import { DEFAULT_APPEARANCE, DEFAULT_APPEARANCE_SETTINGS } from './defaults.js';
import {
  COLOR_MODES,
  DENSITIES,
  FONT_FAMILY_IDS,
  FONT_SCALES,
  type AppearanceFontSettings,
  type AppearanceSection,
  type AppearanceSettings,
} from './schema.js';

const WARN_PREFIX = '[Appearance]';
const TOP_LEVEL_KEYS = ['schemaVersion', 'appearance', 'navigation', 'meta'];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function pickEnum<T extends string>(
  value: unknown,
  allowed: readonly T[],
  fallback: T,
  field: string,
  warnings: string[],
): T {
  if (typeof value === 'string' && (allowed as readonly string[]).includes(value)) {
    return value as T;
  }
  if (value !== undefined) {
    warnings.push(`${field} 非法（${String(value)}），回退 ${fallback}`);
  }
  return fallback;
}

export interface NormalizeAppearanceSettingsResult {
  value: AppearanceSettings;
  warnings: readonly string[];
}

/**
 * 归一化设置文档：非法枚举回退默认，未知顶层字段丢弃，
 * 所有告警合并为一次 console.warn（与 navigation/config.ts 同风格）。
 */
export function normalizeAppearanceSettings(
  input: unknown,
  options: { warn?: boolean } = {},
): NormalizeAppearanceSettingsResult {
  const warnings: string[] = [];

  let raw: Record<string, unknown> = {};
  if (isRecord(input)) {
    raw = input;
  } else if (input !== undefined && input !== null) {
    warnings.push('settings 不是对象，回退默认值');
  }

  for (const key of Object.keys(raw)) {
    if (!TOP_LEVEL_KEYS.includes(key)) warnings.push(`未知字段 ${key} 已忽略`);
  }

  if (raw.appearance !== undefined && !isRecord(raw.appearance)) {
    warnings.push('appearance 不是对象，回退默认值');
  }
  const appearanceRaw = isRecord(raw.appearance) ? raw.appearance : {};

  const fontRaw = isRecord(appearanceRaw.font) ? appearanceRaw.font : {};
  const family = pickEnum(
    fontRaw.family,
    FONT_FAMILY_IDS,
    DEFAULT_APPEARANCE.font.family,
    'appearance.font.family',
    warnings,
  );
  const customFamily =
    family === 'custom' && typeof fontRaw.customFamily === 'string'
      ? fontRaw.customFamily.trim() || undefined
      : undefined;
  const font: AppearanceFontSettings = {
    family,
    ...(customFamily ? { customFamily } : {}),
    scale: pickEnum(
      fontRaw.scale,
      FONT_SCALES,
      DEFAULT_APPEARANCE.font.scale,
      'appearance.font.scale',
      warnings,
    ),
  };

  let theme: AppearanceSection['theme'] = null;
  if (appearanceRaw.theme === null || appearanceRaw.theme === undefined) {
    theme = null;
  } else if (isThemeName(appearanceRaw.theme)) {
    theme = appearanceRaw.theme;
  } else {
    warnings.push(`appearance.theme 未知皮肤 ${String(appearanceRaw.theme)}，回退默认皮肤`);
  }

  const appearance: AppearanceSection = {
    colorMode: pickEnum(
      appearanceRaw.colorMode,
      COLOR_MODES,
      DEFAULT_APPEARANCE.colorMode,
      'appearance.colorMode',
      warnings,
    ),
    theme,
    density: pickEnum(
      appearanceRaw.density,
      DENSITIES,
      DEFAULT_APPEARANCE.density,
      'appearance.density',
      warnings,
    ),
    font,
  };

  if (raw.navigation !== undefined && !isRecord(raw.navigation)) {
    warnings.push('navigation 不是对象，回退空配置');
  }
  const navigation: NavigationConfig = isRecord(raw.navigation)
    ? (raw.navigation as NavigationConfig)
    : {};

  const metaRaw = isRecord(raw.meta) ? raw.meta : {};
  const presetId =
    typeof metaRaw.presetId === 'string' && metaRaw.presetId ? metaRaw.presetId : undefined;

  const value: AppearanceSettings = {
    schemaVersion: DEFAULT_APPEARANCE_SETTINGS.schemaVersion,
    appearance,
    navigation,
    ...(presetId ? { meta: { presetId } } : {}),
  };

  if (options.warn !== false && warnings.length > 0) {
    console.warn(`${WARN_PREFIX} ${warnings.join('；')}`);
  }

  return { value, warnings };
}
```

- [ ] **Step 5: 更新根入口并跑测试**

`packages/appearance/src/index.ts`：

```ts
export * from './schema.js';
export * from './defaults.js';
export * from './normalize.js';
```

```bash
pnpm --filter @pactor-app/appearance test -- normalize
pnpm --filter @pactor-app/appearance typecheck
```

Expected: 3 passed；typecheck 通过。

- [ ] **Step 6: 提交**

```bash
git add packages/appearance
git commit -m "feat(appearance): add settings schema, defaults and normalization"
```

---

### Task 3: 字体与 DOM 应用

**Files:**
- Create: `packages/appearance/src/fonts.ts`
- Create: `packages/appearance/src/apply.ts`
- Modify: `packages/appearance/src/index.ts`
- Test: `packages/appearance/tests/apply.test.ts`

- [ ] **Step 1: 写失败测试**

`packages/appearance/tests/apply.test.ts`：

```ts
// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';

import {
  applyAppearanceSettings,
  appearanceBootstrapScript,
  resetAppearanceSettings,
} from '../src/apply.js';
import { normalizeAppearanceSettings } from '../src/normalize.js';

afterEach(() => {
  resetAppearanceSettings();
});

describe('applyAppearanceSettings', () => {
  it('writes color mode, density and font family', () => {
    const settings = normalizeAppearanceSettings({
      appearance: {
        colorMode: 'dark',
        density: 'compact',
        font: { family: 'pingfang', scale: 'default' },
      },
    }).value;

    applyAppearanceSettings(settings);

    const root = document.documentElement;
    expect(root.getAttribute('data-pactor-theme')).toBe('dark');
    expect(root.getAttribute('data-pactor-size')).toBe('compact');
    expect(root.style.getPropertyValue('--font-sans')).toContain('PingFang SC');
  });

  it('scales text tokens only and removes them on default', () => {
    const comfortable = normalizeAppearanceSettings({
      appearance: { font: { family: 'system', scale: 'comfortable' } },
    }).value;
    applyAppearanceSettings(comfortable);

    const style = document.getElementById('pactor-appearance-text');
    expect(style?.textContent).toContain('--text-base:calc(1rem * 1.0625)');
    expect(style?.textContent).not.toContain('--pactor-control-text');

    applyAppearanceSettings(
      normalizeAppearanceSettings({
        appearance: { font: { family: 'system', scale: 'default' } },
      }).value,
    );
    expect(document.getElementById('pactor-appearance-text')).toBeNull();
  });

  it('produces a bootstrap script with the resolved values', () => {
    const script = appearanceBootstrapScript(
      normalizeAppearanceSettings({
        appearance: { colorMode: 'dark', density: 'comfortable', theme: 'qing-hui' },
      }).value,
    );
    expect(script).toContain("setAttribute('data-pactor-theme','dark')");
    expect(script).toContain("setAttribute('data-pactor-size','comfortable')");
    expect(script).toContain("setAttribute('data-requested-skin','qing-hui')");
  });
});
```

- [ ] **Step 2: 运行测试确认失败**

```bash
pnpm --filter @pactor-app/appearance test -- apply
```

Expected: FAIL，找不到 `../src/apply.js`。

- [ ] **Step 3: 写 fonts.ts**

`packages/appearance/src/fonts.ts`：

```ts
import type { FontFamilyId, FontScale } from './schema.js';

export interface FontFamilyDefinition {
  id: FontFamilyId;
  label: string;
  labelEn: string;
  stack: string;
}

export const FONT_FAMILIES: readonly FontFamilyDefinition[] = [
  {
    id: 'system',
    label: '系统默认',
    labelEn: 'System',
    stack:
      "ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif",
  },
  {
    id: 'pingfang',
    label: '苹方 / 黑体',
    labelEn: 'PingFang',
    stack: "'PingFang SC', 'Hiragino Sans GB', 'Microsoft YaHei', system-ui, sans-serif",
  },
  {
    id: 'source-han',
    label: '思源黑体',
    labelEn: 'Source Han',
    stack: "'Noto Sans SC', 'Source Han Sans SC', 'PingFang SC', system-ui, sans-serif",
  },
  {
    id: 'misans',
    label: 'MiSans',
    labelEn: 'MiSans',
    stack: "'MiSans', 'PingFang SC', system-ui, sans-serif",
  },
  { id: 'custom', label: '自定义', labelEn: 'Custom', stack: '' },
];

const SYSTEM_FAMILY = FONT_FAMILIES[0]!;

/** 取字体栈；custom 但未填时回退系统栈。 */
export function resolveFontStack(family: string, customFamily?: string): string {
  const definition = FONT_FAMILIES.find((item) => item.id === family) ?? SYSTEM_FAMILY;
  if (definition.id === 'custom') {
    return customFamily?.trim() || SYSTEM_FAMILY.stack;
  }
  return definition.stack;
}

export const FONT_SCALE_FACTORS: Record<FontScale, number> = {
  compact: 0.9375,
  default: 1,
  comfortable: 1.0625,
};

/** 文本标尺基准（rem），apply 时乘以倍率写回同名变量。 */
export const TEXT_SCALE_TOKENS: ReadonlyArray<{ token: string; rem: number }> = [
  { token: '--text-xs', rem: 0.75 },
  { token: '--text-sm', rem: 0.875 },
  { token: '--text-base', rem: 1 },
  { token: '--text-lg', rem: 1.125 },
  { token: '--text-xl', rem: 1.25 },
  { token: '--text-2xl', rem: 1.5 },
  { token: '--text-3xl', rem: 1.875 },
  { token: '--text-4xl', rem: 2.25 },
];
```

- [ ] **Step 4: 写 apply.ts**

`packages/appearance/src/apply.ts`：

```ts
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
    ? `d.setAttribute('${THEME_REQUESTED_ATTR}',${JSON.stringify(theme)})`
    : `d.removeAttribute('${THEME_REQUESTED_ATTR}')`;

  return `(function(){var d=document.documentElement;${colorScript};${densityScript};d.style.setProperty('--font-sans',${JSON.stringify(
    stack,
  )});${scaleScript}${themeScript};})();`;
}
```

- [ ] **Step 5: 更新根入口并跑测试**

`packages/appearance/src/index.ts`：

```ts
export * from './schema.js';
export * from './defaults.js';
export * from './normalize.js';
export * from './fonts.js';
export * from './apply.js';
```

```bash
pnpm --filter @pactor-app/appearance test -- apply
```

Expected: 3 passed。

- [ ] **Step 6: 提交**

```bash
git add packages/appearance
git commit -m "feat(appearance): apply color mode, density, fonts and text scale to the DOM"
```

---

### Task 4: 预设

**Files:**
- Create: `packages/appearance/src/presets.ts`
- Modify: `packages/appearance/src/index.ts`
- Test: `packages/appearance/tests/presets.test.ts`

- [ ] **Step 1: 写失败测试**

`packages/appearance/tests/presets.test.ts`：

```ts
import { describe, expect, it } from 'vitest';
import { normalizeNavigationConfig } from '@pactor-app/ui/ui';

import { DEFAULT_APPEARANCE_SETTINGS } from '../src/defaults.js';
import {
  APPEARANCE_PRESETS,
  NAVIGATION_PRESETS,
  applyAppearancePreset,
  applyNavigationPreset,
} from '../src/presets.js';

describe('presets', () => {
  it('ships four appearance presets and nine navigation presets', () => {
    expect(APPEARANCE_PRESETS.map((preset) => preset.id)).toEqual([
      'a1-host',
      'a2-office',
      'a3-focus',
      'a4-reading',
    ]);
    expect(NAVIGATION_PRESETS).toHaveLength(9);
  });

  it('applies an appearance preset and records the preset id', () => {
    const next = applyAppearancePreset(DEFAULT_APPEARANCE_SETTINGS, 'a3-focus');
    expect(next.appearance.colorMode).toBe('dark');
    expect(next.appearance.theme).toBe('ning-ye');
    expect(next.appearance.density).toBe('compact');
    expect(next.appearance.font.family).toBe('pingfang');
    expect(next.appearance.font.scale).toBe('compact');
    expect(next.meta?.presetId).toBe('a3-focus');
  });

  it('applies dock presets with the expected rail config', () => {
    const next = applyNavigationPreset(DEFAULT_APPEARANCE_SETTINGS, 'n08-dock-card');
    const config = normalizeNavigationConfig(next.navigation);
    expect(config.layout).toBe('rail');
    expect(config.rail.variant).toBe('dock');
    expect(config.interaction.behavior).toBe('expand-secondary');
    expect(config.secondaryPanel.variant).toBe('card');
    expect(next.meta?.presetId).toBe('n08-dock-card');
  });

  it('marks custom without touching fields', () => {
    const next = applyAppearancePreset(DEFAULT_APPEARANCE_SETTINGS, 'custom');
    expect(next.appearance).toEqual(DEFAULT_APPEARANCE_SETTINGS.appearance);
    expect(next.meta?.presetId).toBe('custom');
  });
});
```

- [ ] **Step 2: 运行测试确认失败**

```bash
pnpm --filter @pactor-app/appearance test -- presets
```

Expected: FAIL，找不到 `../src/presets.js`。

- [ ] **Step 3: 写 presets.ts**

`packages/appearance/src/presets.ts`：

```ts
import type { NavigationConfig } from '@pactor-app/ui/ui';

import { DEFAULT_APPEARANCE_SETTINGS } from './defaults.js';
import type { AppearanceSection, AppearanceSettings } from './schema.js';

export interface AppearancePreset {
  id: string;
  label: string;
  labelEn: string;
  appearance: AppearanceSection;
}

export const APPEARANCE_PRESETS: readonly AppearancePreset[] = [
  {
    id: 'a1-host',
    label: '跟随宿主',
    labelEn: 'Follow host',
    appearance: { ...DEFAULT_APPEARANCE_SETTINGS.appearance },
  },
  {
    id: 'a2-office',
    label: '办公浅色',
    labelEn: 'Office light',
    appearance: {
      colorMode: 'light',
      theme: 'qing-hui',
      density: 'default',
      font: { family: 'system', scale: 'default' },
    },
  },
  {
    id: 'a3-focus',
    label: '深色专注',
    labelEn: 'Dark focus',
    appearance: {
      colorMode: 'dark',
      theme: 'ning-ye',
      density: 'compact',
      font: { family: 'pingfang', scale: 'compact' },
    },
  },
  {
    id: 'a4-reading',
    label: '宽松阅读',
    labelEn: 'Comfort reading',
    appearance: {
      colorMode: 'light',
      theme: 'qing-ming',
      density: 'comfortable',
      font: { family: 'source-han', scale: 'comfortable' },
    },
  },
];

export interface NavigationPreset {
  id: string;
  label: string;
  labelEn: string;
  navigation: NavigationConfig;
}

const EXPANDED_RAIL_ITEM = { display: 'icon', direction: 'vertical' } as const;

export const NAVIGATION_PRESETS: readonly NavigationPreset[] = [
  {
    id: 'n01-tree',
    label: '树形',
    labelEn: 'Tree',
    navigation: {
      layout: 'expanded',
      expanded: {
        presentation: {
          type: 'tree',
          tree: {
            style: 'line',
            indent: 16,
            expandMode: 'multiple',
            parentAction: 'expand',
            expandIcon: 'chevron',
            expandIconSide: 'right',
          },
        },
        defaultExpanded: 'active-path',
      },
      interaction: { behavior: 'expand-secondary' },
    },
  },
  {
    id: 'n02-accordion',
    label: '手风琴',
    labelEn: 'Accordion',
    navigation: {
      layout: 'expanded',
      expanded: {
        presentation: {
          type: 'accordion',
          accordion: { mode: 'multiple', style: 'plain' },
        },
        defaultExpanded: 'active-path',
      },
      interaction: { behavior: 'expand-secondary' },
    },
  },
  {
    id: 'n03-group',
    label: '分组',
    labelEn: 'Group',
    navigation: {
      layout: 'expanded',
      expanded: {
        presentation: {
          type: 'group',
          group: { collapsible: true, style: 'divider' },
        },
        defaultExpanded: 'active-path',
      },
      interaction: { behavior: 'expand-secondary' },
    },
  },
  {
    id: 'n04-rail-primary',
    label: '全高一级',
    labelEn: 'Full-height primary',
    navigation: {
      layout: 'rail',
      rail: { variant: 'full-height', item: { ...EXPANDED_RAIL_ITEM } },
      interaction: { behavior: 'expand-primary' },
      expanded: { collapsed: { behavior: 'expand-primary' } },
    },
  },
  {
    id: 'n05-rail-card',
    label: '全高 Card',
    labelEn: 'Full-height card',
    navigation: {
      layout: 'rail',
      rail: { variant: 'full-height', item: { ...EXPANDED_RAIL_ITEM } },
      interaction: { behavior: 'expand-secondary' },
      secondaryPanel: { variant: 'card' },
    },
  },
  {
    id: 'n06-rail-panel',
    label: '全高面板',
    labelEn: 'Full-height panel',
    navigation: {
      layout: 'rail',
      rail: { variant: 'full-height', item: { ...EXPANDED_RAIL_ITEM } },
      interaction: { behavior: 'expand-secondary' },
      secondaryPanel: { variant: 'full-height' },
    },
  },
  {
    id: 'n07-dock-primary',
    label: 'Dock 一级',
    labelEn: 'Dock primary',
    navigation: {
      layout: 'rail',
      rail: { variant: 'dock', item: { ...EXPANDED_RAIL_ITEM } },
      interaction: { behavior: 'expand-primary' },
      expanded: { collapsed: { behavior: 'expand-primary' } },
    },
  },
  {
    id: 'n08-dock-card',
    label: 'Dock Card',
    labelEn: 'Dock card',
    navigation: {
      layout: 'rail',
      rail: { variant: 'dock', item: { ...EXPANDED_RAIL_ITEM } },
      interaction: { behavior: 'expand-secondary' },
      secondaryPanel: { variant: 'card' },
    },
  },
  {
    id: 'n09-dock-panel',
    label: 'Dock 面板',
    labelEn: 'Dock panel',
    navigation: {
      layout: 'rail',
      rail: { variant: 'dock', item: { ...EXPANDED_RAIL_ITEM } },
      interaction: { behavior: 'expand-secondary' },
      secondaryPanel: { variant: 'full-height' },
    },
  },
];

export const CUSTOM_PRESET = { id: 'custom', label: '自定义', labelEn: 'Custom' } as const;

/** 外观预设：整体覆盖 appearance 段，只记 presetId。 */
export function applyAppearancePreset(
  current: AppearanceSettings,
  presetId: string,
): AppearanceSettings {
  const preset = APPEARANCE_PRESETS.find((item) => item.id === presetId);
  if (!preset) {
    return { ...current, meta: { ...current.meta, presetId: 'custom' } };
  }
  return {
    ...current,
    appearance: { ...preset.appearance, font: { ...preset.appearance.font } },
    meta: { ...current.meta, presetId: preset.id },
  };
}

/** 导航预设：整体覆盖 navigation 段（未声明字段回落到 ui 默认）。 */
export function applyNavigationPreset(
  current: AppearanceSettings,
  presetId: string,
): AppearanceSettings {
  const preset = NAVIGATION_PRESETS.find((item) => item.id === presetId);
  if (!preset) {
    return { ...current, meta: { ...current.meta, presetId: 'custom' } };
  }
  return {
    ...current,
    navigation: structuredClone(preset.navigation),
    meta: { ...current.meta, presetId: preset.id },
  };
}
```

- [ ] **Step 4: 更新根入口并跑测试**

`packages/appearance/src/index.ts`：

```ts
export * from './schema.js';
export * from './defaults.js';
export * from './normalize.js';
export * from './fonts.js';
export * from './apply.js';
export * from './presets.js';
```

```bash
pnpm --filter @pactor-app/appearance test -- presets
```

Expected: 4 passed。

- [ ] **Step 5: 提交**

```bash
git add packages/appearance
git commit -m "feat(appearance): add appearance and navigation presets"
```

---

### Task 5: 依赖可见性矩阵

**Files:**
- Create: `packages/appearance/src/visibility.ts`
- Modify: `packages/appearance/src/index.ts`
- Test: `packages/appearance/tests/visibility.test.ts`

- [ ] **Step 1: 写失败测试**

`packages/appearance/tests/visibility.test.ts`：

```ts
import { describe, expect, it } from 'vitest';

import { resolveNavigationVisibility } from '../src/visibility.js';

describe('resolveNavigationVisibility', () => {
  it('hides rail fields in expanded layout', () => {
    const v = resolveNavigationVisibility({ layout: 'expanded' });
    expect(v['rail.variant'].hidden).toBe(true);
    expect(v['expanded.size'].enabled).toBe(true);
  });

  it('only enables dock fields for dock variant', () => {
    const dock = resolveNavigationVisibility({ layout: 'rail', rail: { variant: 'dock' } });
    expect(dock['rail.dock'].enabled).toBe(true);
    expect(dock['expanded.size'].hidden).toBe(true);

    const full = resolveNavigationVisibility({ layout: 'rail', rail: { variant: 'full-height' } });
    expect(full['rail.dock'].enabled).toBe(false);
  });

  it('disables hover delays for click trigger', () => {
    const click = resolveNavigationVisibility({ interaction: { trigger: 'click' } });
    expect(click['interaction.openDelay'].enabled).toBe(false);

    const hover = resolveNavigationVisibility({ interaction: { trigger: 'hover' } });
    expect(hover['interaction.openDelay'].enabled).toBe(true);
  });

  it('gates collapsed, indicator and tree-only fields', () => {
    const collapsedOff = resolveNavigationVisibility({
      expanded: { collapse: { enabled: false } },
    });
    expect(collapsedOff['expanded.collapsed.size'].enabled).toBe(false);

    const indicator = resolveNavigationVisibility({
      appearance: { activeStyle: 'indicator' },
    });
    expect(indicator['appearance.indicatorSide'].enabled).toBe(true);

    const soft = resolveNavigationVisibility({ appearance: { activeStyle: 'soft' } });
    expect(soft['appearance.indicatorSide'].enabled).toBe(false);

    const accordion = resolveNavigationVisibility({
      expanded: { presentation: { type: 'accordion' } },
    });
    expect(accordion['expanded.presentation.tree'].enabled).toBe(false);
    expect(accordion['expanded.presentation.accordion'].enabled).toBe(true);
  });
});
```

- [ ] **Step 2: 运行测试确认失败**

```bash
pnpm --filter @pactor-app/appearance test -- visibility
```

Expected: FAIL，找不到 `../src/visibility.js`。

- [ ] **Step 3: 写 visibility.ts**

`packages/appearance/src/visibility.ts`：

```ts
import { normalizeNavigationConfig, type NavigationConfig } from '@pactor-app/ui/ui';

export type NavigationField =
  | 'expanded.size'
  | 'expanded.presentation.type'
  | 'expanded.presentation.tree'
  | 'expanded.presentation.accordion'
  | 'expanded.presentation.group'
  | 'expanded.defaultExpanded'
  | 'expanded.collapse.enabled'
  | 'expanded.collapse.target'
  | 'expanded.collapse.remember'
  | 'expanded.collapse.control'
  | 'expanded.collapsed.size'
  | 'expanded.collapsed.behavior'
  | 'expanded.collapsed.menuScope'
  | 'expanded.collapsed.item'
  | 'rail.variant'
  | 'rail.size'
  | 'rail.item'
  | 'rail.dock'
  | 'interaction.trigger'
  | 'interaction.behavior'
  | 'interaction.openDelay'
  | 'interaction.closeDelay'
  | 'interaction.closeOnSelect'
  | 'interaction.overlay.size'
  | 'primaryPanel'
  | 'secondaryPanel'
  | 'secondaryPanel.width'
  | 'appearance.display'
  | 'appearance.direction'
  | 'appearance.labelLines'
  | 'appearance.activeStyle'
  | 'appearance.indicatorSide'
  | 'appearance.density'
  | 'appearance.iconScope'
  | 'appearance.iconSize'
  | 'appearance.fontSize'
  | 'appearance.background'
  | 'appearance.itemRadius'
  | 'regions.header'
  | 'regions.footer'
  | 'pageNavigation'
  | 'responsive';

export interface FieldVisibility {
  enabled: boolean;
  hidden: boolean;
  reason?: string;
}

export type NavigationVisibility = Record<NavigationField, FieldVisibility>;

interface StateOptions {
  hidden?: boolean;
  reason?: string;
}

function state(enabled: boolean, options: StateOptions = {}): FieldVisibility {
  return {
    enabled,
    hidden: enabled ? false : options.hidden === true,
    ...(enabled || !options.reason ? {} : { reason: options.reason }),
  };
}

/** 给定导航配置，返回每项设置在该状态下的可用性。 */
export function resolveNavigationVisibility(
  config: NavigationConfig = {},
): NavigationVisibility {
  const c = normalizeNavigationConfig(config);

  const expanded = c.layout === 'expanded';
  const rail = c.layout === 'rail';
  const dock = rail && c.rail.variant === 'dock';
  const structure = c.expanded.presentation.type;

  const collapseOn = expanded && c.expanded.collapse.enabled;
  const collapsedList = collapseOn && c.expanded.collapse.target === 'collapsed';
  const primary = c.interaction.behavior === 'expand-primary';
  const secondary = c.interaction.behavior === 'expand-secondary';
  const hover = c.interaction.trigger === 'hover';

  return {
    'expanded.size': state(expanded, { hidden: rail, reason: '展开式布局才生效' }),
    'expanded.presentation.type': state(expanded, { hidden: rail }),
    'expanded.presentation.tree': state(expanded && structure === 'tree', {
      hidden: rail,
      reason: '结构为树形时生效',
    }),
    'expanded.presentation.accordion': state(expanded && structure === 'accordion', {
      hidden: rail,
      reason: '结构为手风琴时生效',
    }),
    'expanded.presentation.group': state(expanded && structure === 'group', {
      hidden: rail,
      reason: '结构为分组时生效',
    }),
    'expanded.defaultExpanded': state(expanded, { hidden: rail }),
    'expanded.collapse.enabled': state(expanded, { hidden: rail }),
    'expanded.collapse.target': state(collapseOn, { hidden: rail, reason: '先开启允许收起' }),
    'expanded.collapse.remember': state(expanded, { hidden: rail }),
    'expanded.collapse.control': state(collapseOn, { hidden: rail, reason: '先开启允许收起' }),
    'expanded.collapsed.size': state(collapsedList, {
      hidden: rail,
      reason: '收起目标为紧凑收起时生效',
    }),
    'expanded.collapsed.behavior': state(collapsedList, {
      hidden: rail,
      reason: '收起目标为紧凑收起时生效',
    }),
    'expanded.collapsed.menuScope': state(
      collapsedList && c.expanded.collapsed.behavior !== 'none',
      { hidden: rail, reason: '收起行为为无展开时不生效' },
    ),
    'expanded.collapsed.item': state(collapsedList, {
      hidden: rail,
      reason: '收起目标为紧凑收起时生效',
    }),
    'rail.variant': state(rail, { hidden: expanded }),
    'rail.size': state(rail, { hidden: expanded }),
    'rail.item': state(rail, { hidden: expanded }),
    'rail.dock': state(dock, { hidden: expanded, reason: '仅 Dock 容器生效' }),
    'interaction.trigger': state(true),
    'interaction.behavior': state(true),
    'interaction.openDelay': state(hover, { reason: '仅悬停触发生效' }),
    'interaction.closeDelay': state(hover, { reason: '仅悬停触发生效' }),
    'interaction.closeOnSelect': state(secondary, { reason: '仅二级浮层生效' }),
    'interaction.overlay.size': state(true),
    primaryPanel: state(primary, { reason: '行为为一级浮层时生效' }),
    secondaryPanel: state(secondary, { reason: '行为为二级浮层时生效' }),
    'secondaryPanel.width': state(secondary && c.secondaryPanel.variant === 'card', {
      reason: '全高面板跟随导航条宽度',
    }),
    'appearance.display': state(expanded, { hidden: rail }),
    'appearance.direction': state(true),
    'appearance.labelLines': state(c.appearance.direction === 'horizontal', {
      reason: '竖排名称按宽度缩放',
    }),
    'appearance.activeStyle': state(true),
    'appearance.indicatorSide': state(c.appearance.activeStyle === 'indicator', {
      reason: '仅指示条样式生效',
    }),
    'appearance.density': state(true),
    'appearance.iconScope': state(true),
    'appearance.iconSize': state(c.appearance.iconScope !== 'none', {
      reason: '图标范围设为隐藏时不生效',
    }),
    'appearance.fontSize': state(true),
    'appearance.background': state(true),
    'appearance.itemRadius': state(true),
    'regions.header': state(expanded, { hidden: rail }),
    'regions.footer': state(expanded, { hidden: rail }),
    pageNavigation: state(true),
    responsive: state(true),
  };
}
```

- [ ] **Step 4: 更新根入口并跑测试**

`packages/appearance/src/index.ts` 末尾追加：

```ts
export * from './visibility.js';
```

```bash
pnpm --filter @pactor-app/appearance test -- visibility
```

Expected: 4 passed。

- [ ] **Step 5: 提交**

```bash
git add packages/appearance
git commit -m "feat(appearance): derive navigation field visibility from config state"
```

---

### Task 6: 服务端 handler 与存储

**Files:**
- Create: `packages/appearance/src/server/handler.ts`
- Create: `packages/appearance/src/server/stores.ts`
- Create: `packages/appearance/src/server/index.ts`
- Test: `packages/appearance/tests/server.test.ts`

- [ ] **Step 1: 写失败测试**

`packages/appearance/tests/server.test.ts`：

```ts
import { describe, expect, it } from 'vitest';

import { createAppearanceSettingsHandler } from '../src/server/handler.js';
import { memorySettingsStore } from '../src/server/stores.js';

describe('createAppearanceSettingsHandler', () => {
  it('saves the whole document on POST and reads it back on GET', async () => {
    const store = memorySettingsStore();
    const handler = createAppearanceSettingsHandler({ store });

    const body = { schemaVersion: 1, appearance: { colorMode: 'dark' }, navigation: {} };
    const saved = await handler(
      new Request('https://example.test/settings', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      }),
    );
    expect(saved.status).toBe(200);

    const read = await handler(new Request('https://example.test/settings'));
    expect(read.status).toBe(200);
    expect(await read.json()).toEqual(body);
  });

  it('rejects invalid JSON and unsupported methods', async () => {
    const handler = createAppearanceSettingsHandler({ store: memorySettingsStore() });

    const bad = await handler(
      new Request('https://example.test/settings', { method: 'POST', body: '{' }),
    );
    expect(bad.status).toBe(400);

    const del = await handler(
      new Request('https://example.test/settings', { method: 'DELETE' }),
    );
    expect(del.status).toBe(405);
  });

  it('honors authorize', async () => {
    const handler = createAppearanceSettingsHandler({
      store: memorySettingsStore(),
      authorize: () => false,
    });
    const response = await handler(new Request('https://example.test/settings'));
    expect(response.status).toBe(401);
  });
});
```

- [ ] **Step 2: 运行测试确认失败**

```bash
pnpm --filter @pactor-app/appearance test -- server
```

Expected: FAIL，找不到 `../src/server/*.js`。

- [ ] **Step 3: 写 handler.ts**

`packages/appearance/src/server/handler.ts`：

```ts
export interface AppearanceSettingsStore {
  read(): Promise<unknown | null>;
  write(value: unknown): Promise<void>;
}

export interface AppearanceSettingsHandlerOptions {
  store: AppearanceSettingsStore;
  /** 宿主自定义鉴权；返回 false 时响应 401 */
  authorize?: (request: Request) => boolean | Promise<boolean>;
}

const JSON_HEADERS = { 'content-type': 'application/json; charset=utf-8' } as const;

function json(status: number, body: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...JSON_HEADERS, ...headers },
  });
}

/**
 * 框架无关的设置接口：GET 返回整份文档，POST/PUT 整份覆盖。
 * 不内建用户 / 租户模型，需要区分时由 authorize + 不同 store 实例决定。
 */
export function createAppearanceSettingsHandler(
  options: AppearanceSettingsHandlerOptions,
): (request: Request) => Promise<Response> {
  let writeChain: Promise<void> = Promise.resolve();

  return async function handler(request: Request): Promise<Response> {
    if (options.authorize && !(await options.authorize(request))) {
      return json(401, { error: 'unauthorized' });
    }

    const method = request.method.toUpperCase();

    if (method === 'GET' || method === 'HEAD') {
      const value = await options.store.read();
      return json(200, value ?? null, { 'cache-control': 'no-store' });
    }

    if (method === 'POST' || method === 'PUT') {
      let body: unknown;
      try {
        body = await request.json();
      } catch {
        return json(400, { error: 'invalid json' });
      }
      writeChain = writeChain.then(() => options.store.write(body));
      await writeChain;
      return json(200, { ok: true });
    }

    return json(405, { error: 'method not allowed' }, { allow: 'GET, HEAD, POST, PUT' });
  };
}
```

- [ ] **Step 4: 写 stores.ts 与 index.ts**

`packages/appearance/src/server/stores.ts`：

```ts
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';

import type { AppearanceSettingsStore } from './handler.js';

/** 进程内存储：重启即失效，适合演示与测试。 */
export function memorySettingsStore(initial: unknown = null): AppearanceSettingsStore {
  let value: unknown = initial;
  return {
    async read() {
      return value;
    },
    async write(next) {
      value = next;
    },
  };
}

/** JSON 文件存储：先写临时文件再 rename，避免半截 JSON。 */
export function fileSettingsStore(path: string): AppearanceSettingsStore {
  return {
    async read() {
      try {
        const text = await readFile(path, 'utf8');
        return text.trim() ? JSON.parse(text) : null;
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null;
        throw error;
      }
    },
    async write(next) {
      await mkdir(dirname(path), { recursive: true });
      const temp = `${path}.${process.pid}.tmp`;
      await writeFile(temp, JSON.stringify(next, null, 2), 'utf8');
      await rename(temp, path);
    },
  };
}
```

`packages/appearance/src/server/index.ts`：

```ts
export { createAppearanceSettingsHandler } from './handler.js';
export type {
  AppearanceSettingsHandlerOptions,
  AppearanceSettingsStore,
} from './handler.js';
export { fileSettingsStore, memorySettingsStore } from './stores.js';
```

- [ ] **Step 5: 跑测试**

```bash
pnpm --filter @pactor-app/appearance test -- server
```

Expected: 3 passed。

- [ ] **Step 6: 提交**

```bash
git add packages/appearance
git commit -m "feat(appearance): add framework-agnostic settings handler and stores"
```

---

### Task 7: 控件与样式

**Files:**
- Create: `packages/appearance/src/react/controls.tsx`
- Create: `packages/appearance/src/react/index.ts`
- Modify: `packages/appearance/src/styles.css`

- [ ] **Step 1: 写控件**

`packages/appearance/src/react/controls.tsx`：

```tsx
'use client';

import type { CSSProperties, ReactNode } from 'react';

export interface Option<T extends string> {
  value: T;
  label: string;
  disabled?: boolean;
}

export interface FieldShellProps {
  label: string;
  hint?: string;
  disabled?: boolean;
  children: ReactNode;
}

export function FieldShell({ label, hint, disabled, children }: FieldShellProps) {
  return (
    <div className="pactor-appearance-field" data-disabled={disabled ? '' : undefined}>
      <div className="pactor-appearance-field-head">
        <span className="pactor-appearance-field-label">{label}</span>
        {hint ? <span className="pactor-appearance-field-hint">{hint}</span> : null}
      </div>
      {children}
    </div>
  );
}

export interface OptionGroupProps<T extends string> {
  label: string;
  hint?: string;
  value: T;
  options: ReadonlyArray<Option<T>>;
  disabled?: boolean;
  onChange: (value: T) => void;
}

export function OptionGroup<T extends string>({
  label,
  hint,
  value,
  options,
  disabled,
  onChange,
}: OptionGroupProps<T>) {
  return (
    <FieldShell label={label} hint={hint} disabled={disabled}>
      <div className="pactor-appearance-options" role="group" aria-label={label}>
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            className="pactor-appearance-option"
            aria-pressed={option.value === value}
            disabled={disabled || option.disabled}
            onClick={() => onChange(option.value)}
          >
            {option.label}
          </button>
        ))}
      </div>
    </FieldShell>
  );
}

export interface NumberFieldProps {
  label: string;
  hint?: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  suffix?: string;
  disabled?: boolean;
  onChange: (value: number) => void;
}

export function NumberField({
  label,
  hint,
  value,
  min,
  max,
  step = 1,
  suffix = 'ms',
  disabled,
  onChange,
}: NumberFieldProps) {
  return (
    <FieldShell label={label} hint={hint} disabled={disabled}>
      <div className="pactor-appearance-range">
        <input
          type="range"
          aria-label={label}
          min={min}
          max={max}
          step={step}
          value={value}
          disabled={disabled}
          onChange={(event) => onChange(Number(event.target.value))}
        />
        <output>
          {value}
          {suffix}
        </output>
      </div>
    </FieldShell>
  );
}

export interface TextFieldProps {
  label: string;
  hint?: string;
  value: string;
  placeholder?: string;
  disabled?: boolean;
  onChange: (value: string) => void;
}

export function TextField({
  label,
  hint,
  value,
  placeholder,
  disabled,
  onChange,
}: TextFieldProps) {
  return (
    <FieldShell label={label} hint={hint} disabled={disabled}>
      <input
        className="pactor-appearance-input"
        aria-label={label}
        value={value}
        placeholder={placeholder}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
      />
    </FieldShell>
  );
}

export interface SelectFieldProps {
  label: string;
  hint?: string;
  value: string;
  options: ReadonlyArray<{ value: string; label: string }>;
  disabled?: boolean;
  onChange: (value: string) => void;
}

export function SelectField({
  label,
  hint,
  value,
  options,
  disabled,
  onChange,
}: SelectFieldProps) {
  return (
    <FieldShell label={label} hint={hint} disabled={disabled}>
      <select
        className="pactor-appearance-input"
        aria-label={label}
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </FieldShell>
  );
}

export function SectionTitle({ title, hint }: { title: string; hint?: string }) {
  const style: CSSProperties = { display: 'flex', gap: 8, alignItems: 'baseline' };
  return (
    <div className="pactor-appearance-section-title" style={style}>
      <strong>{title}</strong>
      {hint ? <span className="pactor-appearance-field-hint">{hint}</span> : null}
    </div>
  );
}
```

- [ ] **Step 2: 写 react/index.ts 占位导出**

`packages/appearance/src/react/index.ts`：

```ts
export { FieldShell, NumberField, OptionGroup, SectionTitle, SelectField, TextField } from './controls.js';
export type {
  FieldShellProps,
  NumberFieldProps,
  Option,
  OptionGroupProps,
  SelectFieldProps,
  TextFieldProps,
} from './controls.js';
```

- [ ] **Step 3: 写完整样式**

`packages/appearance/src/styles.css`：

```css
.pactor-appearance {
  --pactor-appearance-border: var(--border, oklch(0.92 0 0));
  --pactor-appearance-muted: var(--muted-foreground, oklch(0.556 0 0));
  --pactor-appearance-radius: var(--radius-md, 8px);
  display: flex;
  flex-direction: column;
  gap: 16px;
  color: var(--foreground, inherit);
}

.pactor-appearance-layout {
  display: grid;
  gap: 20px;
  grid-template-columns: minmax(320px, 420px) minmax(0, 1fr);
  align-items: start;
}

@media (max-width: 1100px) {
  .pactor-appearance-layout {
    grid-template-columns: minmax(0, 1fr);
  }
}

.pactor-appearance-panel,
.pactor-appearance-preview {
  border: 1px solid var(--pactor-appearance-border);
  border-radius: calc(var(--pactor-appearance-radius) * 1.4);
  background: var(--card, transparent);
  padding: 16px;
}

.pactor-appearance-panel {
  display: flex;
  flex-direction: column;
  gap: 16px;
  max-height: 76vh;
  overflow: auto;
}

.pactor-appearance-stack {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.pactor-appearance-section-title {
  border-top: 1px dashed var(--pactor-appearance-border);
  padding-top: 12px;
  font-size: 13px;
}

.pactor-appearance-section-title:first-child {
  border-top: 0;
  padding-top: 0;
}

.pactor-appearance-field {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.pactor-appearance-field-head {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  align-items: baseline;
}

.pactor-appearance-field-label {
  font-size: 13px;
  font-weight: 500;
}

.pactor-appearance-field-hint {
  font-size: 12px;
  color: var(--pactor-appearance-muted);
}

.pactor-appearance-options {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.pactor-appearance-option {
  min-height: 32px;
  padding: 0 12px;
  border: 1px solid var(--pactor-appearance-border);
  border-radius: var(--pactor-appearance-radius);
  background: transparent;
  color: inherit;
  font-size: 13px;
  cursor: pointer;
}

.pactor-appearance-option[aria-pressed='true'] {
  border-color: var(--primary, currentColor);
  background: color-mix(in oklch, var(--primary, currentColor) 12%, transparent);
  color: var(--primary, inherit);
}

.pactor-appearance-option:disabled,
.pactor-appearance-field[data-disabled] .pactor-appearance-field-label,
.pactor-appearance-field[data-disabled] .pactor-appearance-field-hint {
  opacity: 0.45;
}

.pactor-appearance-option:disabled {
  cursor: not-allowed;
}

.pactor-appearance-input {
  min-height: 34px;
  padding: 0 10px;
  border: 1px solid var(--pactor-appearance-border);
  border-radius: var(--pactor-appearance-radius);
  background: var(--background, transparent);
  color: inherit;
  font-size: 13px;
}

.pactor-appearance-range {
  display: flex;
  align-items: center;
  gap: 12px;
}

.pactor-appearance-range input {
  flex: 1;
}

.pactor-appearance-range output {
  min-width: 64px;
  text-align: right;
  font-size: 12px;
  color: var(--pactor-appearance-muted);
}

.pactor-appearance-tabs {
  display: flex;
  gap: 4px;
  padding: 4px;
  border-radius: var(--pactor-appearance-radius);
  background: var(--muted, rgba(0, 0, 0, 0.04));
}

.pactor-appearance-tab {
  flex: 1;
  min-height: 32px;
  border: 0;
  border-radius: calc(var(--pactor-appearance-radius) * 0.8);
  background: transparent;
  color: inherit;
  font-size: 13px;
  cursor: pointer;
}

.pactor-appearance-tab[aria-selected='true'] {
  background: var(--card, #fff);
  box-shadow: var(--card-shadow, none);
  font-weight: 600;
}

.pactor-appearance-presets {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(96px, 1fr));
  gap: 8px;
}

.pactor-appearance-preset {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 8px;
  border: 1px solid var(--pactor-appearance-border);
  border-radius: var(--pactor-appearance-radius);
  background: transparent;
  color: inherit;
  font-size: 12px;
  cursor: pointer;
}

.pactor-appearance-preset[aria-pressed='true'] {
  border-color: var(--primary, currentColor);
  background: color-mix(in oklch, var(--primary, currentColor) 10%, transparent);
}

.pactor-appearance-preview-stage {
  min-height: 420px;
  height: 60vh;
  border: 1px solid var(--pactor-appearance-border);
  border-radius: var(--pactor-appearance-radius);
  overflow: hidden;
  display: flex;
}

.pactor-appearance-preview-stage > * {
  min-height: 100%;
}

.pactor-appearance-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.pactor-appearance-save {
  min-height: 34px;
  padding: 0 16px;
  border: 0;
  border-radius: var(--pactor-appearance-radius);
  background: var(--primary, #111);
  color: var(--primary-foreground, #fff);
  font-size: 13px;
  cursor: pointer;
}

.pactor-appearance-status {
  font-size: 12px;
  color: var(--pactor-appearance-muted);
}

.pactor-appearance-status[data-state='error'] {
  color: var(--destructive, #b91c1c);
}
```

- [ ] **Step 4: 类型检查**

```bash
pnpm --filter @pactor-app/appearance typecheck
```

Expected: 通过（此时还没有组件测试）。

- [ ] **Step 5: 提交**

```bash
git add packages/appearance
git commit -m "feat(appearance): add settings form controls and panel styles"
```

---

### Task 8: AppearanceProvider 与外观面板

**Files:**
- Create: `packages/appearance/src/react/context.tsx`
- Create: `packages/appearance/src/react/AppearanceSettings.tsx`
- Modify: `packages/appearance/src/react/index.ts`
- Test: `packages/appearance/tests/provider.test.tsx`
- Test: `packages/appearance/tests/appearance-settings.test.tsx`

- [ ] **Step 1: 写失败测试**

`packages/appearance/tests/provider.test.tsx`：

```tsx
// @vitest-environment jsdom
import { render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { AppearanceProvider } from '../src/react/context.js';
import { resetAppearanceSettings } from '../src/apply.js';

afterEach(() => {
  resetAppearanceSettings();
});

describe('AppearanceProvider', () => {
  it('applies default settings on mount and cleans up on unmount', () => {
    const view = render(
      <AppearanceProvider
        defaultSettings={{ appearance: { density: 'compact', colorMode: 'dark' } }}
      >
        <div>content</div>
      </AppearanceProvider>,
    );

    expect(document.documentElement.getAttribute('data-pactor-size')).toBe('compact');
    expect(document.documentElement.getAttribute('data-pactor-theme')).toBe('dark');

    view.unmount();
    expect(document.documentElement.getAttribute('data-pactor-size')).toBeNull();
  });
});
```

`packages/appearance/tests/appearance-settings.test.tsx`：

```tsx
// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { AppearanceSettings } from '../src/react/AppearanceSettings.js';

describe('AppearanceSettings', () => {
  it('emits appearance changes without touching navigation', async () => {
    const onChange = vi.fn();
    render(<AppearanceSettings onChange={onChange} />);

    await userEvent.click(screen.getByRole('button', { name: '深色' }));
    expect(onChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ colorMode: 'dark' }),
    );
  });

  it('reveals a custom font stack input only for custom family', async () => {
    render(<AppearanceSettings />);
    expect(screen.queryByLabelText('自定义字体栈')).toBeNull();

    await userEvent.click(screen.getByRole('button', { name: '自定义' }));
    expect(screen.getByLabelText('自定义字体栈')).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: 运行测试确认失败**

```bash
pnpm --filter @pactor-app/appearance test -- appearance-settings
```

Expected: FAIL，找不到模块。

- [ ] **Step 3: 写 context.tsx**

`packages/appearance/src/react/context.tsx`：

```tsx
'use client';

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

import { applyAppearanceSettings, resetAppearanceSettings } from '../apply.js';
import { normalizeAppearanceSettings } from '../normalize.js';
import type { AppearanceSettings } from '../schema.js';

interface AppearanceContextValue {
  settings: AppearanceSettings;
  setSettings: (next: AppearanceSettings) => void;
}

const AppearanceContext = createContext<AppearanceContextValue | null>(null);

export interface AppearanceProviderProps {
  /** 受控：变化时重新应用 */
  settings?: Partial<AppearanceSettings>;
  /** 非受控初始值 */
  defaultSettings?: Partial<AppearanceSettings>;
  onSettingsChange?: (next: AppearanceSettings) => void;
  children: ReactNode;
}

export function AppearanceProvider({
  settings,
  defaultSettings,
  onSettingsChange,
  children,
}: AppearanceProviderProps) {
  const controlled = settings !== undefined;
  const [internal, setInternal] = useState(() =>
    normalizeAppearanceSettings(defaultSettings, { warn: false }).value,
  );

  const current = useMemo(
    () =>
      controlled
        ? normalizeAppearanceSettings(settings, { warn: false }).value
        : internal,
    [controlled, settings, internal],
  );

  useEffect(() => {
    applyAppearanceSettings(current);
    return () => resetAppearanceSettings();
  }, [current]);

  const value = useMemo<AppearanceContextValue>(
    () => ({
      settings: current,
      setSettings(next) {
        if (!controlled) setInternal(next);
        onSettingsChange?.(next);
      },
    }),
    [current, controlled, onSettingsChange],
  );

  return <AppearanceContext.Provider value={value}>{children}</AppearanceContext.Provider>;
}

export function useAppearanceSettings(): AppearanceContextValue {
  const value = useContext(AppearanceContext);
  if (value === null) {
    throw new Error('useAppearanceSettings 必须在 <AppearanceProvider> 内使用');
  }
  return value;
}
```

- [ ] **Step 4: 写 AppearanceSettings.tsx**

`packages/appearance/src/react/AppearanceSettings.tsx`：

```tsx
'use client';

import { THEMES, type ThemeName } from '@pactor-app/theme';
import { useMemo, useState } from 'react';

import { DEFAULT_APPEARANCE } from '../defaults.js';
import { FONT_FAMILIES } from '../fonts.js';
import type { AppearanceSection, ColorMode, Density, FontFamilyId, FontScale } from '../schema.js';
import { OptionGroup, SectionTitle, TextField } from './controls.js';

const COLOR_MODE_OPTIONS: ReadonlyArray<{ value: ColorMode; label: string }> = [
  { value: 'light', label: '浅色' },
  { value: 'dark', label: '深色' },
  { value: 'system', label: '跟随系统' },
];

const DENSITY_OPTIONS: ReadonlyArray<{ value: Density; label: string }> = [
  { value: 'compact', label: '紧凑' },
  { value: 'default', label: '标准' },
  { value: 'comfortable', label: '舒适' },
];

const FONT_SCALE_OPTIONS: ReadonlyArray<{ value: FontScale; label: string }> = [
  { value: 'compact', label: '紧凑' },
  { value: 'default', label: '标准' },
  { value: 'comfortable', label: '宽松' },
];

const FONT_FAMILY_OPTIONS = FONT_FAMILIES.map((family) => ({
  value: family.id,
  label: family.label,
}));

const DEFAULT_THEME_LABEL = '宿主默认';

export interface AppearanceSettingsProps {
  value?: Partial<AppearanceSection>;
  defaultValue?: Partial<AppearanceSection>;
  onChange?: (next: AppearanceSection) => void;
  /** 限定可选皮肤；缺省展示主题包全部预置 */
  themes?: readonly ThemeName[];
  className?: string;
}

function mergeAppearance(input?: Partial<AppearanceSection>): AppearanceSection {
  return {
    ...DEFAULT_APPEARANCE,
    ...input,
    font: { ...DEFAULT_APPEARANCE.font, ...input?.font },
  };
}

export function AppearanceSettings({
  value,
  defaultValue,
  onChange,
  themes,
  className,
}: AppearanceSettingsProps) {
  const controlled = value !== undefined;
  const [internal, setInternal] = useState(() => mergeAppearance(value ?? defaultValue));
  const current = useMemo(
    () => (controlled ? mergeAppearance(value) : internal),
    [controlled, value, internal],
  );

  const themeOptions = useMemo(() => {
    const list = themes ? THEMES.filter((theme) => themes.includes(theme.name)) : THEMES;
    return [
      { value: '', label: DEFAULT_THEME_LABEL },
      ...list.map((theme) => ({ value: theme.name, label: theme.label })),
    ];
  }, [themes]);

  function commit(next: AppearanceSection) {
    if (!controlled) setInternal(next);
    onChange?.(next);
  }

  function patch(part: Partial<AppearanceSection>) {
    commit({ ...current, ...part, font: { ...current.font, ...part.font } });
  }

  return (
    <div className={`pactor-appearance-stack ${className ?? ''}`.trim()}>
      <SectionTitle title="颜色" />
      <OptionGroup
        label="颜色模式"
        value={current.colorMode}
        options={COLOR_MODE_OPTIONS}
        onChange={(colorMode) => patch({ colorMode })}
      />
      <OptionGroup
        label="主题"
        hint="系统集成的皮肤"
        value={current.theme ?? ''}
        options={themeOptions}
        onChange={(theme) => patch({ theme: theme ? (theme as ThemeName) : null })}
      />

      <SectionTitle title="布局与文字" />
      <OptionGroup
        label="布局密度"
        hint="控件高度 / 行高 / 面板间距"
        value={current.density}
        options={DENSITY_OPTIONS}
        onChange={(density) => patch({ density })}
      />
      <OptionGroup
        label="字体"
        value={current.font.family}
        options={FONT_FAMILY_OPTIONS}
        onChange={(family) => patch({ font: { ...current.font, family: family as FontFamilyId } })}
      />
      {current.font.family === 'custom' ? (
        <TextField
          label="自定义字体栈"
          hint="如 Inter, 'PingFang SC', sans-serif"
          value={current.font.customFamily ?? ''}
          placeholder="Inter, 'PingFang SC', sans-serif"
          onChange={(customFamily) => patch({ font: { ...current.font, customFamily } })}
        />
      ) : null}
      <OptionGroup
        label="字号"
        hint="仅文本标尺，不改变控件高度"
        value={current.font.scale}
        options={FONT_SCALE_OPTIONS}
        onChange={(scale) => patch({ font: { ...current.font, scale } })}
      />
    </div>
  );
}
```

- [ ] **Step 5: 更新 react/index.ts 并跑测试**

`packages/appearance/src/react/index.ts` 追加：

```ts
export { AppearanceProvider, useAppearanceSettings } from './context.js';
export type { AppearanceProviderProps } from './context.js';
export { AppearanceSettings } from './AppearanceSettings.js';
export type { AppearanceSettingsProps } from './AppearanceSettings.js';
```

```bash
pnpm --filter @pactor-app/appearance test -- provider
pnpm --filter @pactor-app/appearance test -- appearance-settings
```

Expected: provider 1 passed；appearance-settings 2 passed。

- [ ] **Step 6: 提交**

```bash
git add packages/appearance
git commit -m "feat(appearance): add appearance provider and appearance settings panel"
```

---

### Task 9: 内建导航预览

**Files:**
- Create: `packages/appearance/src/react/preview.tsx`
- Modify: `packages/appearance/src/react/index.ts`
- Test: `packages/appearance/tests/preview.test.tsx`

- [ ] **Step 1: 写失败测试**

`packages/appearance/tests/preview.test.tsx`：

```tsx
// @vitest-environment jsdom
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { NavigationPreview } from '../src/react/preview.js';

describe('NavigationPreview', () => {
  it('renders the navigation surface with the given config', () => {
    const { container } = render(
      <NavigationPreview
        navigation={{ layout: 'expanded', appearance: { display: 'icon-label' } }}
      />,
    );
    expect(container.querySelector('[data-slot="navigation"]')).not.toBeNull();
    expect(container.textContent).toContain('工作台');
  });
});
```

- [ ] **Step 2: 运行测试确认失败**

```bash
pnpm --filter @pactor-app/appearance test -- preview
```

Expected: FAIL，找不到模块。

- [ ] **Step 3: 写 preview.tsx**

`packages/appearance/src/react/preview.tsx`：

```tsx
'use client';

import {
  NavigationProvider,
  NavigationRoot,
  type NavigationConfig,
  type NavigationItem,
  type NavigationSize,
} from '@pactor-app/ui/ui';
import { Icon } from '@pactor-app/ui';
import type { CSSProperties } from 'react';

export const PREVIEW_ITEMS: readonly NavigationItem[] = [
  { id: 'dashboard', label: '工作台', icon: 'workspace', route: '/dashboard' },
  {
    id: 'analytics',
    type: 'module',
    label: '数据分析',
    icon: 'chart',
    defaultRoute: '/analytics/overview',
    children: [
      { id: 'analytics-overview', label: '数据概览', route: '/analytics/overview' },
      { id: 'analytics-report', label: '报表中心', route: '/analytics/report' },
    ],
  },
  {
    id: 'system',
    type: 'module',
    label: '系统管理',
    icon: 'settings',
    defaultRoute: '/system/settings',
    children: [
      { id: 'system-settings', label: '系统设置', route: '/system/settings' },
      { id: 'system-users', label: '用户管理', route: '/system/users', badge: 3 },
    ],
  },
  { id: 'docs', label: '文档', icon: 'book', route: '/docs' },
];

export interface NavigationPreviewProps {
  navigation: NavigationConfig;
  items?: readonly NavigationItem[];
  size?: NavigationSize;
  activePath?: string;
  className?: string;
  style?: CSSProperties;
}

/** 内建预览：直接渲染 ui 的导航表面（不含主内容区）。 */
export function NavigationPreview({
  navigation,
  items = PREVIEW_ITEMS,
  size = 'md',
  activePath = '/analytics/overview',
  className,
  style,
}: NavigationPreviewProps) {
  return (
    <div className={`pactor-appearance-preview-stage ${className ?? ''}`.trim()} style={style}>
      <NavigationProvider
        items={[...items]}
        navigation={navigation}
        size={size}
        activePath={activePath}
        renderIcon={(name) => <Icon name={name} />}
      >
        <NavigationRoot />
      </NavigationProvider>
    </div>
  );
}
```

- [ ] **Step 4: 更新 react/index.ts 并跑测试**

```ts
export { PREVIEW_ITEMS, NavigationPreview } from './preview.js';
export type { NavigationPreviewProps } from './preview.js';
```

```bash
pnpm --filter @pactor-app/appearance test -- preview
```

Expected: 1 passed。若 `data-slot` 不匹配，运行 `grep -rn 'data-slot' packages/ui/src/ui/navigation/root.tsx packages/ui/src/ui/navigation/layouts/expanded.tsx` 找到实际值后修正断言（不要改组件）。

- [ ] **Step 5: 提交**

```bash
git add packages/appearance
git commit -m "feat(appearance): add built-in navigation preview"
```

---

### Task 10: 导航布局 / 样式 section

**Files:**
- Create: `packages/appearance/src/react/navigation/shared.ts`
- Create: `packages/appearance/src/react/navigation/LayoutSection.tsx`
- Create: `packages/appearance/src/react/navigation/StyleSection.tsx`
- Test: `packages/appearance/tests/navigation-settings.test.tsx`

- [ ] **Step 1: 写 shared.ts**

`packages/appearance/src/react/navigation/shared.ts`：

```ts
import type {
  NavigationAction,
  NavigationConfig,
  NormalizedNavigationConfig,
  NavigationSize,
} from '@pactor-app/ui/ui';

import type { NavigationVisibility } from '../../visibility.js';

export type NavigationTab = 'layout' | 'style' | 'regions';

export interface NavigationDraftApi {
  config: NavigationConfig;
  resolved: NormalizedNavigationConfig;
  visibility: NavigationVisibility;
  update: (path: readonly (string | number)[], value: unknown) => void;
  availableActions?: Record<string, NavigationAction>;
  userMenu?: { enabled: boolean; onChange: (enabled: boolean) => void };
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** 不可变深写：返回新对象，未命中的中间层补空对象。 */
export function setIn(
  source: unknown,
  path: readonly (string | number)[],
  value: unknown,
): unknown {
  if (path.length === 0) return value;
  const [head, ...rest] = path;
  if (head === undefined) return source;

  if (typeof head === 'number') {
    const list = Array.isArray(source) ? [...source] : [];
    list[head] = setIn(list[head], rest, value);
    return list;
  }

  const record = isRecord(source) ? { ...source } : {};
  record[head] = setIn(record[head], rest, value);
  return record;
}

export const SIZE_OPTIONS: ReadonlyArray<{ value: string; label: string }> = [
  { value: 'xs', label: 'XS' },
  { value: 'sm', label: 'SM' },
  { value: 'md', label: 'MD' },
  { value: 'lg', label: 'LG' },
  { value: 'xl', label: 'XL' },
];

export const FOLLOW_SIZE_OPTIONS = [{ value: '', label: '跟随' }, ...SIZE_OPTIONS];

export function sizeValue(size: NavigationSize | undefined): string {
  return size ?? '';
}

export function parseSize(value: string): NavigationSize | undefined {
  return value ? (value as NavigationSize) : undefined;
}
```

- [ ] **Step 2: 写 LayoutSection.tsx**

`packages/appearance/src/react/navigation/LayoutSection.tsx`：

```tsx
'use client';

import { NumberField, OptionGroup, SectionTitle, TextField } from '../controls.js';
import {
  FOLLOW_SIZE_OPTIONS,
  parseSize,
  sizeValue,
  type NavigationDraftApi,
} from './shared.js';

const LAYOUT_OPTIONS = [
  { value: 'expanded', label: '展开式' },
  { value: 'rail', label: '轨式 / Dock' },
] as const;

const RAIL_VARIANT_OPTIONS = [
  { value: 'full-height', label: '全高' },
  { value: 'dock', label: 'Dock' },
] as const;

const DOCK_ALIGN_OPTIONS = [
  { value: 'start', label: '顶部 / 起始' },
  { value: 'center', label: '居中' },
  { value: 'end', label: '底部 / 末端' },
] as const;

const COLLAPSE_TARGET_OPTIONS = [
  { value: 'collapsed', label: '紧凑收起' },
  { value: 'hidden', label: '完全隐藏' },
] as const;

const COLLAPSE_CONTROL_OPTIONS = [
  { value: 'header', label: '顶部' },
  { value: 'footer', label: '底部' },
  { value: 'edge', label: '边缘' },
  { value: 'external', label: '外部' },
] as const;

const COLLAPSED_BEHAVIOR_OPTIONS = [
  { value: 'none', label: '无展开' },
  { value: 'expand-primary', label: '一级浮层' },
  { value: 'expand-navigation', label: '完整导航' },
  { value: 'expand-secondary', label: '二级浮层' },
] as const;

const MENU_SCOPE_OPTIONS = [
  { value: 'module', label: '一级模块' },
  { value: 'leaf', label: '全部入口' },
] as const;

export function LayoutSection({ api }: { api: NavigationDraftApi }) {
  const { resolved: c, visibility: v, update } = api;
  const dock = c.rail.dock;

  return (
    <div className="pactor-appearance-stack">
      <SectionTitle title="基础布局" hint="面板 / 轨道宽度" />
      <OptionGroup
        label="布局形式"
        value={c.layout}
        options={LAYOUT_OPTIONS}
        onChange={(value) => update(['layout'], value)}
      />
      <OptionGroup
        label="轨道容器"
        hint="仅轨式"
        value={c.rail.variant}
        options={RAIL_VARIANT_OPTIONS}
        disabled={!v['rail.variant'].enabled}
        onChange={(value) => update(['rail', 'variant'], value)}
      />
      <OptionGroup
        label="展开宽度"
        hint="expanded.size"
        value={sizeValue(c.expanded.size)}
        options={FOLLOW_SIZE_OPTIONS}
        disabled={!v['expanded.size'].enabled}
        onChange={(value) => update(['expanded', 'size'], parseSize(value))}
      />
      <OptionGroup
        label="常驻宽度"
        hint="rail.size"
        value={sizeValue(c.rail.size)}
        options={FOLLOW_SIZE_OPTIONS}
        disabled={!v['rail.size'].enabled}
        onChange={(value) => update(['rail', 'size'], parseSize(value))}
      />
      <OptionGroup
        label="收起宽度"
        hint="collapsed.size"
        value={sizeValue(c.expanded.collapsed.size)}
        options={FOLLOW_SIZE_OPTIONS}
        disabled={!v['expanded.collapsed.size'].enabled}
        onChange={(value) => update(['expanded', 'collapsed', 'size'], parseSize(value))}
      />
      <OptionGroup
        label="Dock 对齐"
        hint="仅 Dock"
        value={dock.align}
        options={DOCK_ALIGN_OPTIONS}
        disabled={!v['rail.dock'].enabled}
        onChange={(value) => update(['rail', 'dock', 'align'], value)}
      />
      <NumberField
        label="Dock 偏移"
        hint="offset"
        value={dock.offset}
        min={0}
        max={64}
        suffix="px"
        disabled={!v['rail.dock'].enabled}
        onChange={(value) => update(['rail', 'dock', 'offset'], value)}
      />
      <NumberField
        label="Dock 内边距"
        hint="padding"
        value={dock.padding}
        min={0}
        max={32}
        suffix="px"
        disabled={!v['rail.dock'].enabled}
        onChange={(value) => update(['rail', 'dock', 'padding'], value)}
      />
      <NumberField
        label="Dock 间距"
        hint="gap"
        value={dock.gap}
        min={0}
        max={32}
        suffix="px"
        disabled={!v['rail.dock'].enabled}
        onChange={(value) => update(['rail', 'dock', 'gap'], value)}
      />
      <TextField
        label="Dock 最大高度"
        hint="maxHeight"
        value={dock.maxHeight}
        disabled={!v['rail.dock'].enabled}
        onChange={(value) => update(['rail', 'dock', 'maxHeight'], value)}
      />
      <OptionGroup
        label="Dock 圆角"
        value={dock.radius}
        options={['none', 'sm', 'md', 'lg', 'xl', 'full'].map((value) => ({ value, label: value.toUpperCase() }))}
        disabled={!v['rail.dock'].enabled}
        onChange={(value) => update(['rail', 'dock', 'radius'], value)}
      />
      <OptionGroup
        label="Dock 阴影"
        value={dock.shadow}
        options={['none', 'sm', 'md', 'lg', 'xl'].map((value) => ({ value, label: value.toUpperCase() }))}
        disabled={!v['rail.dock'].enabled}
        onChange={(value) => update(['rail', 'dock', 'shadow'], value)}
      />
      <OptionGroup
        label="预留常驻宽度"
        hint="reserve"
        value={dock.reserve ? 'on' : 'off'}
        options={[{ value: 'on', label: '开' }, { value: 'off', label: '关' }]}
        disabled={!v['rail.dock'].enabled}
        onChange={(value) => update(['rail', 'dock', 'reserve'], value === 'on')}
      />

      <SectionTitle title="展开与收起" hint="仅展开式" />
      <OptionGroup
        label="允许收起"
        value={c.expanded.collapse.enabled ? 'on' : 'off'}
        options={[{ value: 'on', label: '开' }, { value: 'off', label: '关' }]}
        disabled={!v['expanded.collapse.enabled'].enabled}
        onChange={(value) => update(['expanded', 'collapse', 'enabled'], value === 'on')}
      />
      <OptionGroup
        label="收起目标"
        value={c.expanded.collapse.target}
        options={COLLAPSE_TARGET_OPTIONS}
        disabled={!v['expanded.collapse.target'].enabled}
        onChange={(value) => update(['expanded', 'collapse', 'target'], value)}
      />
      <OptionGroup
        label="状态记忆"
        hint="布局 + 节点展开"
        value={c.expanded.collapse.remember ? 'on' : 'off'}
        options={[{ value: 'on', label: '开' }, { value: 'off', label: '关' }]}
        disabled={!v['expanded.collapse.remember'].enabled}
        onChange={(value) => update(['expanded', 'collapse', 'remember'], value === 'on')}
      />
      <OptionGroup
        label="折叠控制位置"
        value={c.expanded.collapse.control.position}
        options={COLLAPSE_CONTROL_OPTIONS}
        disabled={!v['expanded.collapse.control'].enabled}
        onChange={(value) => update(['expanded', 'collapse', 'control', 'position'], value)}
      />
      <OptionGroup
        label="收起行为"
        hint="收起态点击图标"
        value={c.expanded.collapsed.behavior}
        options={COLLAPSED_BEHAVIOR_OPTIONS}
        disabled={!v['expanded.collapsed.behavior'].enabled}
        onChange={(value) => update(['expanded', 'collapsed', 'behavior'], value)}
      />
      <OptionGroup
        label="菜单范围"
        value={c.expanded.collapsed.menuScope}
        options={MENU_SCOPE_OPTIONS}
        disabled={!v['expanded.collapsed.menuScope'].enabled}
        onChange={(value) => update(['expanded', 'collapsed', 'menuScope'], value)}
      />
    </div>
  );
}
```

- [ ] **Step 3: 写 StyleSection.tsx**

`packages/appearance/src/react/navigation/StyleSection.tsx`：

```tsx
'use client';

import { NumberField, OptionGroup, SectionTitle } from '../controls.js';
import { FOLLOW_SIZE_OPTIONS, parseSize, sizeValue, type NavigationDraftApi } from './shared.js';

const DISPLAY_OPTIONS = [
  { value: 'icon', label: '仅图标' },
  { value: 'icon-label', label: '图标+文字' },
  { value: 'label', label: '仅文字' },
] as const;

const DIRECTION_OPTIONS = [
  { value: 'horizontal', label: '左右' },
  { value: 'vertical', label: '上下' },
] as const;

const STRUCTURE_OPTIONS = [
  { value: 'tree', label: '树形' },
  { value: 'accordion', label: '手风琴' },
  { value: 'group', label: '分组' },
] as const;

const TREE_STYLE_OPTIONS = [
  { value: 'line', label: '连接线' },
  { value: 'indent', label: '缩进' },
  { value: 'minimal', label: '极简' },
  { value: 'nested', label: '层级背景' },
] as const;

const INDENT_OPTIONS = [
  { value: '12', label: '12' },
  { value: '16', label: '16' },
  { value: '20', label: '20' },
  { value: '24', label: '24' },
] as const;

const EXPAND_ICON_OPTIONS = [
  { value: 'chevron', label: '箭头' },
  { value: 'triangle', label: '三角' },
  { value: 'plus-minus', label: '加减' },
] as const;

const EXPAND_MODE_OPTIONS = [
  { value: 'multiple', label: '多开' },
  { value: 'single-sibling', label: '同级单开' },
] as const;

const PARENT_ACTION_OPTIONS = [
  { value: 'expand', label: '展开' },
  { value: 'navigate', label: '跳转' },
  { value: 'split', label: '分离' },
] as const;

const ACCORDION_MODE_OPTIONS = [
  { value: 'single', label: '单开' },
  { value: 'multiple', label: '多开' },
] as const;

const ACCORDION_STYLE_OPTIONS = [
  { value: 'plain', label: '普通' },
  { value: 'card', label: '卡片' },
  { value: 'divider', label: '分隔线' },
] as const;

const GROUP_STYLE_OPTIONS = [
  { value: 'plain', label: '文字标题' },
  { value: 'divider', label: '分隔线' },
  { value: 'card', label: '卡片' },
  { value: 'hidden', label: '隐藏标题' },
] as const;

const DEFAULT_EXPANDED_OPTIONS = [
  { value: 'none', label: '无' },
  { value: 'first-level', label: '一级' },
  { value: 'active-path', label: '当前路径' },
  { value: 'all', label: '全部' },
] as const;

const TRIGGER_OPTIONS = [
  { value: 'click', label: '点击' },
  { value: 'hover', label: '悬停' },
] as const;

const BEHAVIOR_OPTIONS = [
  { value: 'expand-primary', label: '一级浮层' },
  { value: 'expand-secondary', label: '二级浮层' },
] as const;

const SECONDARY_VARIANT_OPTIONS = [
  { value: 'card', label: '浮动卡片' },
  { value: 'full-height', label: '全高面板' },
] as const;

const SECONDARY_PRESENTATION_OPTIONS = [
  { value: 'list', label: '列表' },
  { value: 'tree', label: '树形' },
  { value: 'accordion', label: '手风琴' },
  { value: 'group', label: '分组' },
] as const;

const ACTIVE_STYLE_OPTIONS = [
  { value: 'soft', label: '柔和' },
  { value: 'indicator', label: '指示条' },
  { value: 'solid', label: '实色' },
  { value: 'outline', label: '描边' },
  { value: 'plain', label: '纯文字' },
  { value: 'pill', label: '胶囊' },
] as const;

const DENSITY_OPTIONS = [
  { value: 'compact', label: '紧凑' },
  { value: 'normal', label: '标准' },
  { value: 'comfortable', label: '舒适' },
] as const;

const BACKGROUND_OPTIONS = [
  { value: 'surface', label: '默认' },
  { value: 'subtle', label: '弱强调' },
  { value: 'transparent', label: '透明' },
  { value: 'brand', label: '品牌' },
  { value: 'glass', label: '玻璃' },
] as const;

const ICON_SCOPE_OPTIONS = [
  { value: 'all', label: '全部' },
  { value: 'parent', label: '仅父级' },
  { value: 'root', label: '仅一级' },
  { value: 'none', label: '隐藏' },
] as const;

const RADIUS_OPTIONS = ['none', 'sm', 'md', 'lg', 'xl', 'full'].map((value) => ({
  value,
  label: value.toUpperCase(),
}));

export function StyleSection({ api }: { api: NavigationDraftApi }) {
  const { resolved: c, visibility: v, update } = api;
  const tree = c.expanded.presentation.tree;
  const accordion = c.expanded.presentation.accordion;
  const group = c.expanded.presentation.group;

  return (
    <div className="pactor-appearance-stack">
      <SectionTitle title="各状态菜单展示" />
      <OptionGroup
        label="展开态展示"
        value={c.appearance.display}
        options={DISPLAY_OPTIONS}
        disabled={!v['appearance.display'].enabled}
        onChange={(value) => update(['appearance', 'display'], value)}
      />
      <OptionGroup
        label="图文排列"
        hint="展开态"
        value={c.appearance.direction}
        options={DIRECTION_OPTIONS}
        onChange={(value) => update(['appearance', 'direction'], value)}
      />
      <OptionGroup
        label="名称行数"
        value={String(c.appearance.labelLines)}
        options={[{ value: '1', label: '单行' }, { value: '2', label: '双行' }]}
        disabled={!v['appearance.labelLines'].enabled}
        onChange={(value) => update(['appearance', 'labelLines'], Number(value))}
      />
      <OptionGroup
        label="固定条展示"
        hint="仅轨式"
        value={c.rail.item.display}
        options={DISPLAY_OPTIONS}
        disabled={!v['rail.item'].enabled}
        onChange={(value) => update(['rail', 'item', 'display'], value)}
      />
      <OptionGroup
        label="固定条排列"
        value={c.rail.item.direction}
        options={DIRECTION_OPTIONS}
        disabled={!v['rail.item'].enabled}
        onChange={(value) => update(['rail', 'item', 'direction'], value)}
      />
      <OptionGroup
        label="收起展示"
        value={c.expanded.collapsed.item.display ?? 'icon'}
        options={DISPLAY_OPTIONS}
        disabled={!v['expanded.collapsed.item'].enabled}
        onChange={(value) => update(['expanded', 'collapsed', 'item', 'display'], value)}
      />
      <OptionGroup
        label="收起排列"
        value={c.expanded.collapsed.item.direction ?? 'vertical'}
        options={DIRECTION_OPTIONS}
        disabled={!v['expanded.collapsed.item'].enabled}
        onChange={(value) => update(['expanded', 'collapsed', 'item', 'direction'], value)}
      />
      <OptionGroup
        label="Tooltip"
        hint="收起态"
        value={c.expanded.collapsed.item.tooltip ?? 'auto'}
        options={[{ value: 'auto', label: '自动' }, { value: 'never', label: '关闭' }]}
        disabled={!v['expanded.collapsed.item'].enabled}
        onChange={(value) => update(['expanded', 'collapsed', 'item', 'tooltip'], value)}
      />
      <OptionGroup
        label="一级浮层展示"
        value={c.primaryPanel.item.display}
        options={DISPLAY_OPTIONS}
        disabled={!v.primaryPanel.enabled}
        onChange={(value) => update(['primaryPanel', 'item', 'display'], value)}
      />
      <OptionGroup
        label="一级浮层排列"
        value={c.primaryPanel.item.direction}
        options={DIRECTION_OPTIONS}
        disabled={!v.primaryPanel.enabled}
        onChange={(value) => update(['primaryPanel', 'item', 'direction'], value)}
      />
      <OptionGroup
        label="二级浮层展示"
        value={c.secondaryPanel.item.display}
        options={DISPLAY_OPTIONS}
        disabled={!v.secondaryPanel.enabled}
        onChange={(value) => update(['secondaryPanel', 'item', 'display'], value)}
      />
      <OptionGroup
        label="二级浮层排列"
        value={c.secondaryPanel.item.direction}
        options={DIRECTION_OPTIONS}
        disabled={!v.secondaryPanel.enabled}
        onChange={(value) => update(['secondaryPanel', 'item', 'direction'], value)}
      />

      <SectionTitle title="结构细节" hint={c.expanded.presentation.type} />
      <OptionGroup
        label="展开结构"
        value={c.expanded.presentation.type}
        options={STRUCTURE_OPTIONS}
        disabled={!v['expanded.presentation.type'].enabled}
        onChange={(value) => update(['expanded', 'presentation', 'type'], value)}
      />
      <OptionGroup
        label="默认展开"
        value={c.expanded.defaultExpanded}
        options={DEFAULT_EXPANDED_OPTIONS}
        disabled={!v['expanded.defaultExpanded'].enabled}
        onChange={(value) => update(['expanded', 'defaultExpanded'], value)}
      />
      <OptionGroup
        label="树形风格"
        value={tree.style}
        options={TREE_STYLE_OPTIONS}
        disabled={!v['expanded.presentation.tree'].enabled}
        onChange={(value) => update(['expanded', 'presentation', 'tree', 'style'], value)}
      />
      <OptionGroup
        label="缩进 / px"
        value={String(tree.indent)}
        options={INDENT_OPTIONS}
        disabled={!v['expanded.presentation.tree'].enabled}
        onChange={(value) => update(['expanded', 'presentation', 'tree', 'indent'], Number(value))}
      />
      <OptionGroup
        label="展开指示"
        value={tree.expandIcon}
        options={EXPAND_ICON_OPTIONS}
        disabled={!v['expanded.presentation.tree'].enabled}
        onChange={(value) => update(['expanded', 'presentation', 'tree', 'expandIcon'], value)}
      />
      <OptionGroup
        label="指示位置"
        value={tree.expandIconSide}
        options={[{ value: 'left', label: '左侧' }, { value: 'right', label: '右侧' }]}
        disabled={!v['expanded.presentation.tree'].enabled}
        onChange={(value) => update(['expanded', 'presentation', 'tree', 'expandIconSide'], value)}
      />
      <OptionGroup
        label="展开模式"
        value={tree.expandMode}
        options={EXPAND_MODE_OPTIONS}
        disabled={!v['expanded.presentation.tree'].enabled}
        onChange={(value) => update(['expanded', 'presentation', 'tree', 'expandMode'], value)}
      />
      <OptionGroup
        label="父节点行为"
        value={tree.parentAction}
        options={PARENT_ACTION_OPTIONS}
        disabled={!v['expanded.presentation.tree'].enabled}
        onChange={(value) => update(['expanded', 'presentation', 'tree', 'parentAction'], value)}
      />
      <OptionGroup
        label="展开模式"
        hint="手风琴"
        value={accordion.mode}
        options={ACCORDION_MODE_OPTIONS}
        disabled={!v['expanded.presentation.accordion'].enabled}
        onChange={(value) => update(['expanded', 'presentation', 'accordion', 'mode'], value)}
      />
      <OptionGroup
        label="手风琴风格"
        value={accordion.style}
        options={ACCORDION_STYLE_OPTIONS}
        disabled={!v['expanded.presentation.accordion'].enabled}
        onChange={(value) => update(['expanded', 'presentation', 'accordion', 'style'], value)}
      />
      <OptionGroup
        label="分组风格"
        value={group.style}
        options={GROUP_STYLE_OPTIONS}
        disabled={!v['expanded.presentation.group'].enabled}
        onChange={(value) => update(['expanded', 'presentation', 'group', 'style'], value)}
      />
      <OptionGroup
        label="允许分组折叠"
        value={group.collapsible ? 'on' : 'off'}
        options={[{ value: 'on', label: '开' }, { value: 'off', label: '关' }]}
        disabled={!v['expanded.presentation.group'].enabled}
        onChange={(value) => update(['expanded', 'presentation', 'group', 'collapsible'], value === 'on')}
      />

      <SectionTitle title="临时展开交互" hint="浮层" />
      <OptionGroup
        label="收起行为"
        value={c.interaction.behavior}
        options={BEHAVIOR_OPTIONS}
        onChange={(value) => update(['interaction', 'behavior'], value)}
      />
      <OptionGroup
        label="触发方式"
        value={c.interaction.trigger}
        options={TRIGGER_OPTIONS}
        onChange={(value) => update(['interaction', 'trigger'], value)}
      />
      <NumberField
        label="打开延迟"
        hint="悬停 → 浮层打开"
        value={c.interaction.openDelay}
        min={0}
        max={600}
        step={10}
        disabled={!v['interaction.openDelay'].enabled}
        onChange={(value) => update(['interaction', 'openDelay'], value)}
      />
      <NumberField
        label="关闭延迟"
        hint="离开 → 浮层关闭"
        value={c.interaction.closeDelay}
        min={0}
        max={900}
        step={10}
        disabled={!v['interaction.closeDelay'].enabled}
        onChange={(value) => update(['interaction', 'closeDelay'], value)}
      />
      <OptionGroup
        label="浮层宽度"
        hint="面板 size"
        value={sizeValue(c.interaction.overlay.size)}
        options={FOLLOW_SIZE_OPTIONS}
        onChange={(value) => update(['interaction', 'overlay', 'size'], parseSize(value))}
      />
      <OptionGroup
        label="选择后关闭浮层"
        value={c.interaction.closeOnSelect ? 'on' : 'off'}
        options={[{ value: 'on', label: '开' }, { value: 'off', label: '关' }]}
        disabled={!v['interaction.closeOnSelect'].enabled}
        onChange={(value) => update(['interaction', 'closeOnSelect'], value === 'on')}
      />
      <OptionGroup
        label="二级浮层形态"
        value={c.secondaryPanel.variant}
        options={SECONDARY_VARIANT_OPTIONS}
        disabled={!v.secondaryPanel.enabled}
        onChange={(value) => update(['secondaryPanel', 'variant'], value)}
      />
      <OptionGroup
        label="二级浮层结构"
        value={c.secondaryPanel.presentation}
        options={SECONDARY_PRESENTATION_OPTIONS}
        disabled={!v.secondaryPanel.enabled}
        onChange={(value) => update(['secondaryPanel', 'presentation'], value)}
      />

      <SectionTitle title="视觉" />
      <OptionGroup
        label="导航容器"
        value={c.appearance.background}
        options={BACKGROUND_OPTIONS}
        onChange={(value) => update(['appearance', 'background'], value)}
      />
      <OptionGroup
        label="密度"
        value={c.appearance.density}
        options={DENSITY_OPTIONS}
        onChange={(value) => update(['appearance', 'density'], value)}
      />
      <OptionGroup
        label="图标大小"
        hint="auto 跟随密度"
        value={sizeValue(c.appearance.iconSize)}
        options={FOLLOW_SIZE_OPTIONS}
        disabled={!v['appearance.iconSize'].enabled}
        onChange={(value) => update(['appearance', 'iconSize'], parseSize(value))}
      />
      <OptionGroup
        label="文字大小"
        hint="auto 跟随密度"
        value={sizeValue(c.appearance.fontSize)}
        options={FOLLOW_SIZE_OPTIONS}
        onChange={(value) => update(['appearance', 'fontSize'], parseSize(value))}
      />
      <OptionGroup
        label="选中样式"
        value={c.appearance.activeStyle}
        options={ACTIVE_STYLE_OPTIONS}
        onChange={(value) => update(['appearance', 'activeStyle'], value)}
      />
      <OptionGroup
        label="指示条位置"
        hint="选中样式为指示条时生效"
        value={c.appearance.indicatorSide}
        options={[{ value: 'left', label: '左侧' }, { value: 'right', label: '右侧' }]}
        disabled={!v['appearance.indicatorSide'].enabled}
        onChange={(value) => update(['appearance', 'indicatorSide'], value)}
      />
      <OptionGroup
        label="图标范围"
        value={c.appearance.iconScope}
        options={ICON_SCOPE_OPTIONS}
        onChange={(value) => update(['appearance', 'iconScope'], value)}
      />
      <OptionGroup
        label="菜单项圆角"
        value={c.appearance.itemRadius}
        options={RADIUS_OPTIONS}
        onChange={(value) => update(['appearance', 'itemRadius'], value)}
      />
    </div>
  );
}
```

- [ ] **Step 4: 写导航面板测试（先只覆盖 section 联动）**

`packages/appearance/tests/navigation-settings.test.tsx`：

```tsx
// @vitest-environment jsdom
import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { LayoutSection } from '../src/react/navigation/LayoutSection.js';
import { setIn } from '../src/react/navigation/shared.js';
import { normalizeNavigationConfig, type NavigationConfig } from '@pactor-app/ui/ui';
import { resolveNavigationVisibility } from '../src/visibility.js';

describe('LayoutSection', () => {
  it('switches to rail and disables expanded-only fields', async () => {
    let config: NavigationConfig = { layout: 'expanded' };
    const { rerender } = render(
      <LayoutSection
        api={{
          config,
          resolved: normalizeNavigationConfig(config),
          visibility: resolveNavigationVisibility(config),
          update: (path, value) => {
            config = setIn(config, path, value) as NavigationConfig;
          },
        }}
      />,
    );

    await userEvent.click(renderedButton('轨式 / Dock'));

    expect(config.layout).toBe('rail');
    rerender(
      <LayoutSection
        api={{
          config,
          resolved: normalizeNavigationConfig(config),
          visibility: resolveNavigationVisibility(config),
          update: (path, value) => {
            config = setIn(config, path, value) as NavigationConfig;
          },
        }}
      />,
    );
    expect(renderedButton('展开式').disabled).toBe(false);
    expect(renderedButton('XS').disabled).toBe(true);
  });
});

function renderedButton(name: string): HTMLButtonElement {
  const button = Array.from(document.querySelectorAll('button')).find(
    (item) => item.textContent === name,
  );
  if (!button) throw new Error(`button ${name} not found`);
  return button as HTMLButtonElement;
}
```

- [ ] **Step 5: 跑测试**

```bash
pnpm --filter @pactor-app/appearance test -- navigation-settings
```

Expected: 1 passed。若断言失败，先确认 `LayoutSection` 已渲染 `展开宽度` 的选项组，再据实修正断言（不要为了让测试通过而隐藏字段）。

- [ ] **Step 6: 提交**

```bash
git add packages/appearance
git commit -m "feat(appearance): add navigation layout and style sections"
```

---

### Task 11: 区域 section 与 NavigationSettings 外壳

**Files:**
- Create: `packages/appearance/src/react/navigation/RegionsSection.tsx`
- Create: `packages/appearance/src/react/NavigationSettings.tsx`
- Modify: `packages/appearance/src/react/index.ts`
- Test: `packages/appearance/tests/navigation-settings.test.tsx`（追加用例）

- [ ] **Step 1: 写 RegionsSection.tsx**

`packages/appearance/src/react/navigation/RegionsSection.tsx`：

```tsx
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
```

> 注意：`NavigationRegionNode` 需要从 `@pactor-app/ui/ui` 导出。若未导出，先在 `packages/ui/src/ui/navigation/index.ts` 的类型导出块补一行 `NavigationRegionConfig` / `NavigationRegionNode`，再继续。

- [ ] **Step 2: 写 NavigationSettings.tsx**

`packages/appearance/src/react/NavigationSettings.tsx`：

```tsx
'use client';

import {
  normalizeNavigationConfig,
  type NavigationAction,
  type NavigationConfig,
  type NavigationItem,
  type NavigationSize,
} from '@pactor-app/ui/ui';
import { useMemo, useState } from 'react';

import {
  CUSTOM_PRESET,
  NAVIGATION_PRESETS,
  applyNavigationPreset,
} from '../presets.js';
import type { AppearanceSettings } from '../schema.js';
import { resolveNavigationVisibility } from '../visibility.js';
import { LayoutSection } from './navigation/LayoutSection.js';
import { StyleSection } from './navigation/StyleSection.js';
import { RegionsSection } from './navigation/RegionsSection.js';
import { setIn, type NavigationTab } from './navigation/shared.js';
import { NavigationPreview } from './preview.js';

const TABS: ReadonlyArray<{ id: NavigationTab; label: string }> = [
  { id: 'layout', label: '布局' },
  { id: 'style', label: '样式' },
  { id: 'regions', label: '区域' },
];

export interface NavigationSettingsProps {
  value?: NavigationConfig;
  defaultValue?: NavigationConfig;
  onChange?: (next: NavigationConfig) => void;
  preview?: boolean;
  previewItems?: readonly NavigationItem[];
  previewSize?: NavigationSize;
  availableActions?: Record<string, NavigationAction>;
  userMenu?: { enabled: boolean; onChange: (enabled: boolean) => void };
  /** 当前文档的 presetId，用于高亮预设卡片 */
  presetId?: string;
  /** 切预设时回传整份 settings（含 meta），不传则只改导航段 */
  onSettingsChange?: (next: AppearanceSettings) => void;
  onPresetChange?: (presetId: string) => void;
  className?: string;
}

export function NavigationSettings({
  value,
  defaultValue,
  onChange,
  preview = true,
  previewItems,
  previewSize,
  availableActions,
  userMenu,
  presetId,
  onSettingsChange,
  onPresetChange,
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

  function applyPreset(id: string) {
    const current: AppearanceSettings = {
      schemaVersion: 1,
      appearance: {
        colorMode: 'system',
        theme: null,
        density: 'default',
        font: { family: 'system', scale: 'default' },
      },
      navigation: config,
      meta: presetId ? { presetId } : undefined,
    };
    const next = applyNavigationPreset(current, id);
    if (onSettingsChange) onSettingsChange(next);
    else commit(next.navigation);
    onPresetChange?.(next.meta?.presetId ?? 'custom');
  }

  const api = { config, resolved, visibility, update, availableActions, userMenu };

  return (
    <div className={`pactor-appearance ${className ?? ''}`.trim()}>
      <div className="pactor-appearance-presets" role="group" aria-label="导航预设">
        {NAVIGATION_PRESETS.map((preset) => (
          <button
            key={preset.id}
            type="button"
            className="pactor-appearance-preset"
            aria-pressed={presetId === preset.id}
            onClick={() => applyPreset(preset.id)}
          >
            {preset.label}
          </button>
        ))}
        <button
          type="button"
          className="pactor-appearance-preset"
          aria-pressed={presetId === CUSTOM_PRESET.id || !presetId}
          onClick={() => {
            onPresetChange?.(CUSTOM_PRESET.id);
            onSettingsChange?.({
              schemaVersion: 1,
              appearance: {
                colorMode: 'system',
                theme: null,
                density: 'default',
                font: { family: 'system', scale: 'default' },
              },
              navigation: config,
              meta: { presetId: CUSTOM_PRESET.id },
            });
          }}
        >
          {CUSTOM_PRESET.label}
        </button>
      </div>

      <div className="pactor-appearance-layout">
        <div className="pactor-appearance-panel">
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
          {tab === 'regions' ? <RegionsSection api={api} /> : null}
        </div>
        {preview ? (
          <div className="pactor-appearance-preview">
            <NavigationPreview
              navigation={config}
              items={previewItems}
              size={previewSize}
            />
          </div>
        ) : null}
      </div>
    </div>
  );
}
```

- [ ] **Step 3: 追加导航面板交互测试**

在 `packages/appearance/tests/navigation-settings.test.tsx` 末尾追加：

```tsx
import { NavigationSettings } from '../src/react/NavigationSettings.js';

describe('NavigationSettings', () => {
  it('highlights the active preset and switches tabs', async () => {
    const onChange = vi.fn();
    render(<NavigationSettings defaultValue={{}} presetId="n01-tree" onChange={onChange} />);

    expect(screen.getByRole('button', { name: '树形' })).toHaveAttribute('aria-pressed', 'true');
    await userEvent.click(screen.getByRole('tab', { name: '样式' }));
    expect(screen.getByText('结构细节')).toBeInTheDocument();
  });

  it('does not write any field when custom is chosen', async () => {
    const onPresetChange = vi.fn();
    const onSettingsChange = vi.fn();
    render(
      <NavigationSettings
        defaultValue={{ layout: 'rail' }}
        presetId="n01-tree"
        onPresetChange={onPresetChange}
        onSettingsChange={onSettingsChange}
      />,
    );

    await userEvent.click(screen.getByRole('button', { name: '自定义' }));
    expect(onPresetChange).toHaveBeenCalledWith('custom');
    const next = onSettingsChange.mock.calls.at(-1)?.[0];
    expect(next.navigation).toEqual({ layout: 'rail' });
  });
});
```

同时把文件头部的 import 补齐：`import { render, screen } from '@testing-library/react';`、`import userEvent from '@testing-library/user-event';`、`import { describe, expect, it, vi } from 'vitest';`。

- [ ] **Step 4: 更新 react/index.ts 并跑测试**

```ts
export { NavigationSettings } from './NavigationSettings.js';
export type { NavigationSettingsProps } from './NavigationSettings.js';
export { LayoutSection } from './navigation/LayoutSection.js';
export { StyleSection } from './navigation/StyleSection.js';
export { RegionsSection } from './navigation/RegionsSection.js';
export { setIn } from './navigation/shared.js';
export type { NavigationDraftApi, NavigationTab } from './navigation/shared.js';
```

```bash
pnpm --filter @pactor-app/appearance test -- navigation-settings
```

Expected: 3 passed。

- [ ] **Step 5: 提交**

```bash
git add packages/appearance
git commit -m "feat(appearance): add navigation settings panel with built-in preview"
```

---

### Task 12: AppearanceStudio（组合 + 保存）

**Files:**
- Create: `packages/appearance/src/react/AppearanceStudio.tsx`
- Modify: `packages/appearance/src/react/index.ts`
- Test: `packages/appearance/tests/studio.test.tsx`

- [ ] **Step 1: 写失败测试**

`packages/appearance/tests/studio.test.tsx`：

```tsx
// @vitest-environment jsdom
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AppearanceStudio } from '../src/react/AppearanceStudio.js';
import { resetAppearanceSettings } from '../src/apply.js';

afterEach(() => {
  resetAppearanceSettings();
  vi.restoreAllMocks();
});

describe('AppearanceStudio', () => {
  it('posts the whole document to the save endpoint', async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ ok: true }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);

    render(<AppearanceStudio saveEndpoint="/api/general-app/appearance" />);
    await userEvent.click(screen.getByRole('button', { name: '保存' }));

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('/api/general-app/appearance');
    expect(init.method).toBe('POST');
    const body = JSON.parse(String(init.body));
    expect(body.schemaVersion).toBe(1);
    expect(body.appearance.colorMode).toBe('system');
    expect(body.navigation).toBeTypeOf('object');
  });

  it('keeps edits and reports an error when saving fails', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('nope', { status: 500 })),
    );

    render(<AppearanceStudio saveEndpoint="/api/x" />);
    await userEvent.click(screen.getByRole('button', { name: '深色' }));
    await userEvent.click(screen.getByRole('button', { name: '保存' }));

    await screen.findByText('保存失败');
    expect(screen.getByRole('button', { name: '深色' })).toHaveAttribute('aria-pressed', 'true');
  });
});
```

- [ ] **Step 2: 运行测试确认失败**

```bash
pnpm --filter @pactor-app/appearance test -- studio
```

Expected: FAIL，找不到 `../src/react/AppearanceStudio.js`。

- [ ] **Step 3: 写 AppearanceStudio.tsx**

`packages/appearance/src/react/AppearanceStudio.tsx`：

```tsx
'use client';

import type { NavigationAction, NavigationItem } from '@pactor-app/ui/ui';
import { useEffect, useMemo, useRef, useState } from 'react';

import { applyAppearanceSettings } from '../apply.js';
import { normalizeAppearanceSettings } from '../normalize.js';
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

  const incomingKey = useMemo(
    () => JSON.stringify(defaultValue ?? null),
    [defaultValue],
  );

  const draft = useMemo(
    () =>
      controlled
        ? normalizeAppearanceSettings(value, { warn: false }).value
        : internal,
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
            onChange={(appearance) => commit({ ...draft, appearance })}
          />
        </div>
      ) : (
        <NavigationSettings
          value={draft.navigation}
          presetId={draft.meta?.presetId}
          previewItems={previewItems}
          availableActions={availableActions}
          userMenu={userMenu}
          onChange={(navigation) => commit({ ...draft, navigation })}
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
```

- [ ] **Step 4: 更新 react/index.ts 并跑测试**

```ts
export { AppearanceStudio } from './AppearanceStudio.js';
export type { AppearanceStudioProps } from './AppearanceStudio.js';
```

```bash
pnpm --filter @pactor-app/appearance test
pnpm --filter @pactor-app/appearance typecheck
```

Expected: 全部测试通过；typecheck 通过。

- [ ] **Step 5: 提交**

```bash
git add packages/appearance
git commit -m "feat(appearance): add appearance studio with save endpoint"
```

---

### Task 13: general-app 演示页

**Files:**
- Modify: `starters/apps-shell-starter/pactor-apps/general-app/package.json`
- Create: `starters/apps-shell-starter/pactor-apps/general-app/src/backend/api/appearance.ts`
- Modify: `starters/apps-shell-starter/pactor-apps/general-app/src/backend/api/index.ts`
- Create: `starters/apps-shell-starter/pactor-apps/general-app/src/backend/pages/yaml/general-app/appearance.yaml`
- Modify: `starters/apps-shell-starter/pactor-apps/general-app/src/backend/pages/yaml/sitemap.yaml`
- Create: `starters/apps-shell-starter/pactor-apps/general-app/src/frontend/components/appearance-studio.tsx`
- Modify: `starters/apps-shell-starter/pactor-apps/general-app/src/frontend/components/index.ts`
- Modify: `starters/apps-shell-starter/pactor-apps/general-app/src/app/layout.tsx`
- Modify: `starters/apps-shell-starter/pactor-apps/general-app/module/client.ts`
- Modify: `starters/apps-shell-starter/pactor-apps/general-app/public/i18n/zh-CN/app.yaml`
- Modify: `starters/apps-shell-starter/pactor-apps/general-app/public/i18n/en-US/app.yaml`

- [ ] **Step 1: 加依赖与样式引入**

`package.json` 的 `devDependencies` 增加：

```json
"@pactor-app/appearance": "link:../../../../packages/appearance",
```

`peerDependencies` 增加：

```json
"@pactor-app/appearance": ">=0.1.0",
```

`src/app/layout.tsx` 顶部（在已有 CSS import 之后）加：

```ts
import "@pactor-app/appearance/styles.css";
```

`module/client.ts` 顶部（在 starter-pages.css 之后）加：

```ts
import "@pactor-app/appearance/styles.css";
```

- [ ] **Step 2: 写后端 handler 并注册**

`src/backend/api/appearance.ts`：

```ts
import {
  DEFAULT_APPEARANCE_SETTINGS,
  type AppearanceSettings,
} from "@pactor-app/appearance";
import {
  createAppearanceSettingsHandler,
  memorySettingsStore,
} from "@pactor-app/appearance/server";

import { findUserBySession, SESSION_COOKIE } from "./accounts";
import { corsHeaders, requestCookies } from "./http";

type Store = ReturnType<typeof memorySettingsStore>;
const state = globalThis as typeof globalThis & { starterAppearanceStore?: Store };
state.starterAppearanceStore ??= memorySettingsStore(
  DEFAULT_APPEARANCE_SETTINGS satisfies AppearanceSettings,
);

const handler = createAppearanceSettingsHandler({
  store: state.starterAppearanceStore,
  authorize: (request) =>
    !!findUserBySession(requestCookies(request).get(SESSION_COOKIE)),
});

async function withCors(response: Response, request: Request): Promise<Response> {
  const headers = new Headers(response.headers);
  for (const [key, value] of Object.entries(corsHeaders(request))) {
    headers.set(key, value);
  }
  return new Response(response.body, { status: response.status, headers });
}

export async function GET(request: Request) {
  return withCors(await handler(request), request);
}

export async function POST(request: Request) {
  return withCors(await handler(request), request);
}
```

`src/backend/api/index.ts`：加入 import 与映射：

```ts
import * as appearance from "./appearance";
```

```ts
const handlers: Record<string, Record<string, unknown>> = {
  appearance,
  dashboard,
  // …原有项保持不变
};
```

- [ ] **Step 3: 写页面与菜单**

`src/backend/pages/yaml/general-app/appearance.yaml`：

```yaml
dsl: "1.0"
page:
  id: appearance
  title: "$i18n{page.appearance.title:外观设置}"
i18n: { namespaces: [app] }
dataSources:
  appearance:
    type: http
    autoLoad: true
    request: { method: GET, url: /api/general-app/appearance }
body:
  type: Page
  props: { className: appearance-page }
  children:
    - type: PageHeader
      props:
        title: "$i18n{page.appearance.title:外观设置}"
        description: "$i18n{appearance.subtitle:颜色模式、主题、字体与导航形态的统一配置。}"
    - type: Alert
      when: ${dataStatus.appearance.error != null}
      props:
        variant: warning
        message: "$i18n{appearance.loadError:未能读取已保存的配置，当前展示默认值。}"
    - type: AppearanceStudio
      props:
        settings: "${data.appearance}"
        saveEndpoint: /api/general-app/appearance
```

`src/backend/pages/yaml/sitemap.yaml` 的 `pages` 追加：

```yaml
  - { id: appearance, path: /appearance, title: 外观设置, version: 1, lazy: true }
```

`menus` 的「系统管理」分组内追加：

```yaml
      - { id: appearance, type: page, pageId: appearance, path: /appearance, title: 外观设置 }
```

- [ ] **Step 4: 注册自定义组件**

`src/frontend/components/appearance-studio.tsx`：

```tsx
"use client";

import { AppearanceStudio } from "@pactor-app/appearance/react";
import type { AppearanceSettings } from "@pactor-app/appearance";

export interface AppearanceStudioPanelProps {
  settings?: AppearanceSettings;
  saveEndpoint?: string;
}

/** DSL 适配层：把页面注入的设置文档与保存地址接到 AppearanceStudio。 */
export function AppearanceStudioPanel({
  settings,
  saveEndpoint,
}: AppearanceStudioPanelProps) {
  return <AppearanceStudio defaultValue={settings} saveEndpoint={saveEndpoint} />;
}
```

`src/frontend/components/index.ts` 增加：

```ts
import { AppearanceStudioPanel } from "./appearance-studio";
```

```ts
export const pactorComponents: Record<string, unknown> = {
  AppearanceStudio: AppearanceStudioPanel,
  // …原有项保持不变
};
```

- [ ] **Step 5: 文案**

`public/i18n/zh-CN/app.yaml` 追加：

```yaml
page.appearance.title: 外观设置
appearance.subtitle: 颜色模式、主题、字体与导航形态的统一配置。
appearance.loadError: 未能读取已保存的配置，当前展示默认值。
menu.appearance: 外观设置
```

`public/i18n/en-US/app.yaml` 追加：

```yaml
page.appearance.title: Appearance
appearance.subtitle: Colors, theme, typography and navigation in one place.
appearance.loadError: Failed to load saved settings, showing defaults.
menu.appearance: Appearance
```

- [ ] **Step 6: 安装、类型检查、构建**

```bash
cd /Users/yxy/works/innospots-gen/pactor/starters/apps-shell-starter/pactor-apps/general-app
pnpm install
pnpm typecheck
pnpm build
```

Expected: typecheck 与 build 通过。若 `@pactor-app/appearance` 解析失败，确认先在仓库根跑过 `pnpm --filter @pactor-app/appearance build`。

- [ ] **Step 7: 提交**

```bash
git add starters/apps-shell-starter/pactor-apps/general-app
git commit -m "feat(general-app): add appearance settings demo page"
```

---

### Task 14: 端到端验收与文档

**Files:**
- Modify: `docs/theme-and-style.md`（新增一节指向新包）
- Modify: `packages/theme/README.md`? 不改
- Create: `packages/appearance/README.md`

- [ ] **Step 1: 写 README**

`packages/appearance/README.md`：

```markdown
# @pactor-app/appearance

外观与导航设置：一份 JSON 文档同时描述颜色模式、主题、布局密度、字体与导航形态。

## 入口

- `@pactor-app/appearance`：类型、默认值、归一化、预设、依赖矩阵、apply（无 React）
- `@pactor-app/appearance/react`：`AppearanceProvider` / `AppearanceSettings` / `NavigationSettings` / `AppearanceStudio`
- `@pactor-app/appearance/server`：`createAppearanceSettingsHandler` / `memorySettingsStore` / `fileSettingsStore`
- `@pactor-app/appearance/styles.css`

## 最小用法

```tsx
import { AppearanceStudio } from '@pactor-app/appearance/react';
import '@pactor-app/appearance/styles.css';

<AppearanceStudio saveEndpoint="/api/appearance" defaultValue={settingsFromServer} />;
```

保存时 POST 整份文档：

```json
{
  "schemaVersion": 1,
  "appearance": { "colorMode": "system", "theme": null, "density": "default", "font": { "family": "system", "scale": "default" } },
  "navigation": {},
  "meta": { "presetId": "a1-host" }
}
```

## 约定

- 组件不发 GET：初值由宿主经 props 注入，保存走 `saveEndpoint` 或 `onSave`。
- 不写 localStorage，不使用 shell 的偏好键。
- 预设只是批量填入，不是模式；任意字段都可单独修改，`meta.presetId` 变 `custom`。
- 字号档位只覆盖 `--text-*`，控件文本仍跟随 `data-pactor-size` 的布局密度。
- 首屏可用 `appearanceBootstrapScript(settings)` 内联，避免皮肤闪动。
```

- [ ] **Step 2: 在 theme-and-style.md 增加指引**

在 `docs/theme-and-style.md` 的「6. 字体与字号」之后插入：

```markdown
### 6.3 运行时设置面板

`@pactor-app/appearance` 提供外观与导航设置：

- 外观：颜色模式 / 主题 / 布局密度（`data-pactor-size`）/ 字体族（`--font-sans`）/ 字号档位（覆盖 `--text-*`，倍率 0.9375 / 1 / 1.0625）；
- 导航：直接生成 ui 的 `NavigationConfig`，按依赖矩阵显示可用项，内建实时预览；
- 持久化：整份 JSON `POST` 到宿主提供的地址，不使用本文件的 localStorage 契约（`pactor.theme` / `pactor.mode` / `pactor.size` 仍只属于 shell 的本地偏好）。

实现见 `packages/appearance/README.md`。
```

- [ ] **Step 3: 手动验收（并被记录在 PR 描述里）**

```bash
cd /Users/yxy/works/innospots-gen/pactor
pnpm --filter @pactor-app/appearance test
pnpm --filter @pactor-app/appearance build

cd starters/apps-shell-starter/pactor-apps/general-app
pnpm dev   # http://localhost:8030/appearance
```

核对清单：

- [ ] 左侧「外观」tab 切颜色模式，页面立即变深/浅；选「跟随系统」后切系统主题，页面跟随。
- [ ] 切主题，皮肤 CSS 生效，无闪回默认皮肤。
- [ ] 切布局密度，按钮 / 表格行高变化；切字号，仅文字变化，按钮高度不变。
- [ ] 「导航」tab：切到轨式 / Dock，展开式相关项隐藏，Dock 项出现；触发方式切悬停后延迟滑块可用。
- [ ] 选中样式切「指示条」后指示条位置可设；切回柔和后灰显。
- [ ] 点任意预设，左侧预览与页面同步；再改任一字段，预设高亮消失（可 custom）。
- [ ] 点「保存」，刷新页面后配置仍在（进程内存储，重启失效属预期）。
- [ ] 未登录直接访问 `/api/general-app/appearance` 返回 401。

- [ ] **Step 4: 提交**

```bash
git add packages/appearance docs/theme-and-style.md
git commit -m "docs(appearance): document settings package and acceptance checklist"
```

---

## 自检

- 覆盖：schema（Task 2）、apply（Task 3）、预设 + custom（Task 4）、依赖矩阵（Task 5）、服务端（Task 6）、控件与样式（Task 7）、Provider（Task 8）、外观面板（Task 8）、内建预览（Task 9）、布局/样式 section（Task 10）、区域与面板外壳（Task 11）、保存（Task 12）、演示页（Task 13）、验收与文档（Task 14）。
- 无占位符：所有代码步骤都给出可粘贴实现；唯一条件分支（`NavigationRegionNode` 未导出）给出了明确的补充位置与判定命令。
- 类型一致：`AppearanceSettings` / `AppearanceSection` / `NavigationConfig` 在全部任务中同名同形；`setIn` 只在 Task 10 定义、Task 11 复用；`applyAppearancePreset` / `applyNavigationPreset` 在 Task 4 定义、Task 11 调用。

---

## 执行修正（落地时与计划的差异）

1. **ui 公共导出**：`@pactor-app/ui/ui` 原本没有导出 `normalizeNavigationConfig` / `defaultNavigationConfig` / `NormalizedNavigationConfig` / `NavigationRegionNode` 等，Task 4–11 依赖它们，已在 `packages/ui/src/ui/index.ts` 补齐值导出与类型导出（独立提交）。
2. **根入口必须真无 React**：`visibility.ts` 原先运行时调用 ui 的 `normalizeNavigationConfig`，导致根入口把 React 带进模块图，Next Route Handler（RSC 边界）引用 `DEFAULT_APPEARANCE_SETTINGS` 会构建失败。改为在 `visibility.ts` 内只读可见性需要的字段并本地补默认值，根入口不再引用 ui 运行时。
3. **`@types/node`**：`./server` 的 `node:fs/promises` 需要类型，计划外补了 `@types/node` devDependency（避免手写 ambient 声明）。
4. **测试断言**：仓库未安装 `@testing-library/jest-dom`，全部断言改为原生 DOM（`getAttribute` / `not.toBeNull()`）；jsdom 测试补 `afterEach(cleanup)`（本包未开 vitest globals）。
5. **外观预设补齐**：`AppearanceSettings` 增加可选 `presetId` / `onPresetSelect`，渲染 A1–A4 + 自定义；`AppearanceStudio` 接好预设并在手动改字段时把 `meta.presetId` 置为 `custom`（计划要求，初版漏实现）。
6. **演示接口不鉴权**：general-app 独立运行（8030）没有登录入口，`/api/general-app/appearance` 的 handler 省略 `authorize`；接入 Shell 后页面访问仍受模块 access 约束。
7. **安装工具链**：本机 pnpm 12 会重写 v9 锁文件（大范围 peer 后缀漂移），统一用 `pnpm@10` 安装，锁文件只保留新增 importer。

## 二次修正（评审后）

- Task 9/12 的「内建预览 / 应用框架」被移除：`preview.tsx`、`app-frame.tsx` 及其测试删除；`AppearanceStudio` 回到纯设置页。
- 新增 `packages/shell/src/client/ShellNavigation.tsx` 与 `appearance-settings.tsx`，默认 `admin` 布局改用 `ShellNavigation`；shell starter 新增 `/api/settings/appearance` 与 `.data/appearance.json` 共享存储。
- `NavigationSettings` 收敛为 14 个设置项（见 spec 的实现后调整），`LayoutSection` / `StyleSection` / `RegionsSection` 重写。
- 布局密度联动导航密度（`withNavigationDensity`），主题选择改为色卡。

## 三次修正（导航形态 + 默认主题）

- 导航设置改为形态优先：`expanded` / `rail`（全高）/ `dock` 三张卡片，预设按形态过滤，设置项随形态切换。
- `LayoutSection` 重写为形态选择 + 各形态专属项；`RegionsSection` 只在展开式显示折叠控制。
- `SkinHeadScript` 增加 `skin` / `mode` 覆盖参数：服务端保存的设置为准，`skin=null` 表示不使用皮肤并覆盖 localStorage。
- shell starter 根 layout 改为 async，读取 `.data/appearance.json` 后下发首屏皮肤。
- web-shell `tsconfig` 增加 `next` / `next/*` paths，消除根目录与 starter 两份 next 导致的类型冲突（`pnpm build` 恢复通过）。

## 四次修正（实时预览）

- 新增 `src/live-preview.ts`：`publishAppearancePreview` / `readAppearancePreview` / `subscribeAppearancePreview`。
- `AppearanceStudio` 每次改动发布草稿，卸载时清空；`ShellAppearanceProvider` 优先消费草稿。
