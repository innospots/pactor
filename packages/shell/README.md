# `@pactor-app/shell`

Pactor **App Shell** 能力包：面向 **Next.js App Router** 的容器组件、Runtime DSL API 工厂、模块 API 分发，以及 **构建期模块装配 CLI**。

> 架构全貌、模块化打包、资源隔离与宿主集成步骤见仓库文档：  
> **[`docs/frontend-modular-architecture.md`](../../docs/frontend-modular-architecture.md)**  
> 可运行样板：[`starters/apps-shell-starter/web-shell`](../../starters/apps-shell-starter/web-shell/README.md)

## 包职责

| 能力 | 说明 |
| --- | --- |
| **Client** | `AppShell`（菜单 / 皮肤 / 布局）、`PactorShellHost`（`SitemapApp` + 模块 extensions 合并） |
| **Server** | `getRuntimePage`、`resolvePublicPath`、`createModuleDispatcher`、`buildRuntimeBootstrap` |
| **Routes 工厂** | `createRuntimeHandlers`（bootstrap / pages / fragments 的 Next Route Handler） |
| **装配** | `assembleModules`、`validateModules`（读 `module-list.json`，写 `.generated/pactor` 与 `public/modules`） |
| **Next 胶水** | `withShell`、`SkinHeadScript`、主题资源 helper |
| **CLI** | `pactor-shell assemble` \| `validate` \| `theme sync` \| `theme check` |

业务模块 **不依赖** 本包；仅 **Shell 宿主** 依赖本包完成装配与运行时外壳。

## 安装与 peer

```bash
pnpm add @pactor-app/shell pactor-app @pactor-app/theme next react react-dom
```

`react`、`next`、`pactor-app` 等为 **peerDependencies**，须与 UI 模块 `peerDependencies` 版本区间兼容。

## 导出

```text
@pactor-app/shell              → client 组件（同 ./client）
@pactor-app/shell/client
@pactor-app/shell/server
@pactor-app/shell/server/routes
@pactor-app/shell/next
@pactor-app/shell/styles.css
bin: pactor-shell
```

## 宿主最小集成

1. **`src/modules/module-list.json`** — 启用已 `npm install` 的 UI 模块包（须含 `exports["./manifest"]`）。
2. **`pnpm exec pactor-shell assemble`** — 生成：
   - `.generated/pactor/client-registry.ts` → 传给 `PactorShellHost` 的 `extensions`
   - `.generated/pactor/module-styles.ts` → 在 workspace layout 中 import
   - `.generated/pactor/server-registry.ts` → 传给 `createModuleDispatcher`
3. **Layout / API 路由** — 参考 [`web-shell/src`](../../starters/apps-shell-starter/web-shell/src)。

```tsx
// client
import { PactorShellHost } from "@pactor-app/shell/client";
import { moduleExtensions } from "@generated/pactor/client-registry";

<PactorShellHost extensions={moduleExtensions} locale="zh-CN" />
```

```ts
// app/api/modules/[moduleId]/[[...path]]/route.ts
import { createModuleDispatcher } from "@pactor-app/shell/server";
import { moduleServers } from "@generated/pactor/server-registry";

const dispatch = createModuleDispatcher(moduleServers);
export const GET = dispatch;
// POST, PUT, …
```

## 外壳导航与外观设置

`PactorShellHost` 内置 `ShellNavigation`，默认 admin 布局（`packages/shell/assets/site/layouts/admin.layout.yaml`）用它渲染会话菜单：

- 导航资源：sitemap 菜单树（`{ key, label, icon, children }`）映射为 ui `NavigationItem`；分组（有子级无路径）在展开式「分组」结构下保留，tree / accordion / rail / dock 下按模块处理。
- 外观来源：`ShellAppearanceProvider` 拉取 `GET /api/settings/appearance`（宿主提供，返回整份外观 JSON），应用到 `data-pactor-theme` / `data-pactor-size` / `--font-sans` 并驱动导航布局与密度；`appearance.theme === null` 时清除本地旧皮肤，走中性基座。
- 实时刷新：设置页编辑时广播草稿（`pactor:appearance-preview-change`），保存后广播 `pactor:appearance-settings-change`；provider 据此重新拉取，导航即时更新。

宿主端点参考 `starters/apps-shell-starter/web-shell/src/app/api/settings/appearance/route.ts`（`fileSettingsStore` 与模块写同一份 `.data/appearance.json`）。

## 装配器行为（摘要）

`assembleModules()`（[`src/assemble/assemble.ts`](src/assemble/assemble.ts)）：

1. 清空 `.generated/pactor` 与 `public/modules`（保留 `.gitkeep`）
2. 装配 Shell 自带站点（`src/shell` 叠加包内默认站点）
3. 对每个启用模块：读 `manifest` → 合并路由/菜单/页面 → 复制 DSL → 复制 `assetsRoot` → 登记 client/server
4. 写出 `routes.json`、`pages.json`、`client-registry.ts`、`module-styles.ts`、`server-registry.ts` 等

校验：`pactor-shell validate`（[`src/assemble/validate.ts`](src/assemble/validate.ts)）。

## 模块扩展合并与隔离

[`src/client/register-extensions.ts`](src/client/register-extensions.ts) 将各模块 `extensions.components` / `actions` 合并为全局注册表，并为每个键提供 **`moduleId/key` 命名空间别名**；冲突时告警。文案表 `messages` 按 locale 合并供 DSL `t()` 使用。

## 设计文档

- 包级设计备忘：[`docs/superpowers/specs/2026-11-14-app-shell-package-design.md`](../../docs/superpowers/specs/2026-11-14-app-shell-package-design.md)
- 实现计划：[`docs/superpowers/plans/2026-11-14-app-shell-package.md`](../../docs/superpowers/plans/2026-11-14-app-shell-package.md)

## 开发

在 monorepo 根目录按常规包脚本构建 / 测试本包；装配逻辑单测见 [`tests/assemble.test.ts`](tests/assemble.test.ts)。