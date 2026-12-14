# @pactor-app/appearance

外观与导航设置：一份 JSON 文档同时描述颜色模式、主题、布局密度、字体与导航形态，并给出可嵌入的设置面板与可替换存储的服务端接口。

## 安装

```bash
pnpm add @pactor-app/appearance
```

- Node `>=18`；React `>=18` 仅 `./react` 子入口需要（peerDependency）。
- 样式随包发布：`import '@pactor-app/appearance/styles.css'`。

## 入口

| 入口 | 内容 | 是否依赖 React |
| --- | --- | --- |
| `@pactor-app/appearance` | 类型与枚举（`AppearanceSettings` / `AppearanceSection` / `COLOR_MODES` 等）、默认值、归一化、字体映射、预设、依赖矩阵、apply | 否 |
| `@pactor-app/appearance/react` | `AppearanceProvider` / `AppearanceSettings` / `NavigationSettings` / `AppearanceStudio` 及基础控件 | 是 |
| `@pactor-app/appearance/server` | `createAppearanceSettingsHandler` / `memorySettingsStore` / `fileSettingsStore` | 否（仅 handler 用标准 `Request` / `Response`） |
| `@pactor-app/appearance/styles.css` | 面板、预设按钮、主题色卡样式 | — |

根入口保持框架无关：只做数据与 DOM 应用（`apply.ts` 在无 `document` 的环境直接返回），可以安全地从 Next Route Handler、RSC 边界或纯 Node 脚本引用。

## 数据契约

```ts
interface AppearanceSettings {
  schemaVersion: 1;
  appearance: {
    colorMode: 'light' | 'dark' | 'system';
    theme: ThemeName | null; // null = 宿主基础皮肤
    density: 'compact' | 'default' | 'comfortable'; // -> data-pactor-size
    font: {
      family: 'system' | 'pingfang' | 'source-han' | 'misans' | 'custom';
      customFamily?: string; // family='custom' 时生效
      scale: 'compact' | 'default' | 'comfortable'; // 只覆盖 --text-*
    };
  };
  navigation: NavigationConfig; // 直接复用 @pactor-app/ui 的模型
  meta?: { presetId?: string }; // 仅作展示线索，不参与生效计算
}
```

归一化入口：`normalizeAppearanceSettings(input, { warn? })` 返回 `{ value, warnings }`；非法枚举回退默认值、未知顶层字段丢弃，多条告警合并成一次 `console.warn`（前缀 `[Appearance]`）。

## 最小用法

```tsx
'use client';

import type { AppearanceSettings } from '@pactor-app/appearance';
import { AppearanceStudio } from '@pactor-app/appearance/react';
import '@pactor-app/appearance/styles.css';

export function SettingsPanel({ settings }: { settings?: AppearanceSettings }) {
  return <AppearanceStudio initialValues={settings} onSubmit={save} />;
}
```

`AppearanceStudio` 内含「外观 / 导航」两个 tab，外观改动即时写入页面（`applyAppearanceSettings`），底部「保存」发请求。

## 数据契约（对齐 Form / 表单组件）

与 Pactor 的 `Form` 一致：**数据源负责读，页面动作负责写**，组件本身不碰网络。

- 读取：页面 `dataSources` 拉取文档，经 `initialValues`（或 `value`）注入；数据源刷新且用户没有未保存改动时自动采用新值。
- 编辑：`onValuesChange(draft)` 回传草稿，可接 `setState`。
- 保存：底部「保存」只触发 `onSubmit(settings)`；由页面 DSL 用 `request` 动作提交整份 JSON，成功后再 `reload` 数据源并 `message` 提示。
- 清除 localStorage 依赖：默认不写 `pactor.theme` / `pactor.mode` / `pactor.size`，配置真相在宿主存储；需要兼容旧壳层的皮肤持久化时，可在自己的 apply 调用里传 `{ persistTheme: true }`（`AppearanceStudio` / `AppearanceProvider` 不透出该开关）。

`./server` 提供的 handler 已经覆盖读写两端：

```ts
// app/api/appearance/route.ts
import { createAppearanceSettingsHandler, memorySettingsStore } from '@pactor-app/appearance/server';

const store = memorySettingsStore(/* 初值，例如 DEFAULT_APPEARANCE_SETTINGS */);
const handler = createAppearanceSettingsHandler({
  store,
  authorize: (request) => Boolean(request.headers.get('cookie')), // 返回 false -> 401
});

export const GET = handler; // 宿主首屏读取（服务端也可直接 store.read()）
export const POST = handler; // 整份覆盖
```

- `GET` / `HEAD` 返回整份文档（`cache-control: no-store`），空存储返回 `null`；`POST` / `PUT` 整份覆盖，串行写入避免并发覆盖；其它方法 `405`。
- 存储可换：`memorySettingsStore(initial)` 进程内（重启失效），`fileSettingsStore(path)` 先写临时文件再 `rename`；也可自行实现 `{ read, write }`。
- 不内建用户 / 租户模型：需要区分时用 `authorize` 配合不同的 store 实例。

## 预设

预设是**批量填入**，不是模式：

- 数据层提供外观 4 套（跟随宿主 / 办公浅色 / 深色专注 / 宽松阅读）与导航 9 套（树形、手风琴、分组、全高一级/Card/面板、Dock 一级/Card/面板），另加 `custom`。
- `NavigationSettings` 与 `AppearanceSettings` 都内建预设按钮：传 `presetId` + `onPresetSelect` 即渲染；`AppearanceStudio` 已把两者接好（外观预设走 `applyAppearancePreset`）。
- 任意字段都可以在选中预设后单独修改，不会锁死。
- `meta.presetId` 只用于高亮预设按钮，**不参与生效计算**；`AppearanceStudio` 里手动改任一字段会自动把它置为 `custom`，单独用面板时由宿主决定。

## 字号与密度

- 布局密度写 `data-pactor-size="compact | comfortable"`（default 时移除属性），影响控件高度、行高、面板间距。
- 字号档位只覆盖 `--text-*`（倍率 `0.9375 / 1 / 1.0625`，写成内联 `<style id="pactor-appearance-text">`），**不改变控件高度**；控件文本仍跟随 `data-pactor-size`。
- 字体族写 `--font-sans`；`custom` 但未填字体栈时回退系统栈。

## 其它组件

```tsx
// 全局应用（在根 layout 内包一层，卸载时自动 reset）
<AppearanceProvider defaultSettings={serverSettings}>{children}</AppearanceProvider>

// 只用外观面板（受控，Section 粒度）
<AppearanceSettings
  value={appearance}
  onChange={setAppearance}
  themes={['qing-hui', 'ning-ye']}
  presetId={presetId}
  onPresetSelect={(id) => setSettings(applyAppearancePreset(settings, id))}
/>

// 只用导航面板（配置直接喂给页面上的 Navigation，不做单独预览）
<NavigationSettings value={navigation} presetId={presetId} onChange={setNavigation} />
```

## 首屏防闪烁

```ts
import { appearanceBootstrapScript } from '@pactor-app/appearance';

// 服务端拼进 <head> 内联脚本：先落 data-pactor-theme / data-pactor-size / --font-sans
const html = `<script>${appearanceBootstrapScript(settings)}</script>`;
```

皮肤（`theme`）本身按需异步加载，脚本只写入 `data-requested-skin` 提示待加载的皮肤，避免阻塞首屏。

## 开发

```bash
pnpm --filter @pactor-app/appearance test
pnpm --filter @pactor-app/appearance typecheck
pnpm --filter @pactor-app/appearance build
```

## 与外壳（Shell）集成

设置文档是唯一事实来源。外壳按下面的方式把配置接到真实导航上（参考
`starters/apps-shell-starter/web-shell` 与 `@pactor-app/shell` 的 `ShellNavigation`）：

1. 宿主导出一条只读端点，返回整份文档：

```ts
// app/api/settings/appearance/route.ts
import { fileSettingsStore } from '@pactor-app/appearance/server';
const store = fileSettingsStore('.data/appearance.json');
export async function GET() {
  return Response.json((await store.read()) ?? null);
}
```

2. 用 `ShellAppearanceProvider` 拉取并应用外观，`ShellNavigation` 用
   `withNavigationDensity(settings).navigation` 渲染 `Navigation`；
3. 设置页保存成功后广播 `pactor:appearance-settings-change`（`APPEARANCE_SETTINGS_EVENT`），
   外壳重新拉取，导航布局 / 密度 / 选中样式即时更新，无需刷新页面。

导航面板按三种顶层形态组织：**展开式**（宽度 / 允许收起 / 收起行为）、
**轨式**（宽度 / 浮层行为 / 浮层形态 / 触发方式）、**Dock**（宽度 / 对齐 / 浮层行为 /
浮层形态 / 触发方式）；「样式」tab（菜单展示、图文排列、选中样式、容器背景）三形态共用。
预设按形态过滤，其余字段仍可在 JSON 中配置，只是不进入面板。

## DSL 数据源接入（推荐）

与 `Form` / `DictionaryEditor` 的既有约定一致：读取走 `dataSources`，保存走 `onSubmit` + `request` 动作。

```yaml
dataSources:
  appearance:
    type: http
    autoLoad: true
    request: { method: GET, url: /api/general-app/appearance }

body:
  - type: AppearanceStudio
    props:
      initialValues: ${data.appearance}
    events:
      onSubmit:
        - id: saveAppearance
          action: request
          params:
            method: POST
            url: /api/general-app/appearance
            body: ${event}
        - action: if
          params:
            condition: ${actions.saveAppearance != null && actions.saveAppearance.ok != false}
            then:
              - action: reload
                params: { dataSource: appearance }
              - action: message
                params: { text: 已保存, messageType: success }
            else:
              - action: message
                params: { text: 保存失败，请重试, messageType: error }
```

- 组件不发起 GET / POST；`endpoint`、`onSaved`、`onError` 等旧命名已移除。
- 保存成功后草稿清除，Shell 外壳会在预览结束（离开页面）时重新拉取已保存配置。
