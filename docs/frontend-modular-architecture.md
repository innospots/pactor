# Pactor 前端模块化架构

日期：2026-12-08  
状态：与 `starters/apps-shell-starter`、`@pactor-app/shell`、`@pactor-app/module-pack` 当前实现一致

本文说明 Pactor 的 **前端模块化设计**、**模块化打包**、**Shell 宿主集成**，以及 **模块间资源隔离** 与 **Shell 如何消费各模块资源**。动手接入时请结合：

| 材料 | 路径 |
| --- | --- |
| 最薄宿主样板 | [`starters/apps-shell-starter/web-shell`](../starters/apps-shell-starter/web-shell/README.md) |
| Shell 能力包 | [`packages/shell`](../packages/shell/README.md) |
| 模块打包契约（技能内详表） | [`.cursor/skills/pactor-module/references/module-pack-contract.md`](../.cursor/skills/pactor-module/references/module-pack-contract.md) |
| apps-shell 装配流程 | [`.cursor/skills/pactor-module/references/apps-shell-integration.md`](../.cursor/skills/pactor-module/references/apps-shell-integration.md) |
| 包级设计备忘 | [`docs/superpowers/specs/2026-11-14-app-shell-package-design.md`](./superpowers/specs/2026-11-14-app-shell-package-design.md) |

---

## 1. 架构原则

**Build-time Composition（构建期装配） + Runtime DSL Loading（运行期经 API 加载 DSL）**

- 生产环境只有一个对外 **Next.js Shell** 进程；业务模块不单独起生产 Next。
- 模块以 **npm 包（tgz）** 交付：Manifest、YAML 页面 DSL、client 扩展、静态资源、可选 server API；**不是**把整站 `.next` 当插件嵌入。
- 模块变更走 **install → assemble → next build** 流水线，**不做**浏览器运行时动态 `npm install`（一期非目标）。

```text
┌─────────────────────────────────────────────────────────────────┐
│                     Web Shell（唯一 Next 进程）                    │
│  AppShell / PactorShellHost · Runtime API · 会话 · 全局主题       │
└───────────────┬───────────────────────────────┬─────────────────┘
                │ 构建期 assemble                 │ 运行期
                ▼                                 ▼
┌───────────────────────────┐       ┌────────────────────────────┐
│ .generated/pactor/*       │       │ GET /api/runtime/bootstrap │
│ public/modules/<id>/<ver> │       │ GET /api/runtime/pages/…   │
│ client-registry / styles  │       │ /api/modules/<moduleId>/*  │
└───────────────────────────┘       └────────────────────────────┘
                ▲
                │ pactor module build + npm pack
┌───────────────────────────┐
│ UI 模块工程（pactor-apps/*）│  可独立 pnpm dev / next build
│ dist-module/ + *.tgz        │
└───────────────────────────┘
```

---

## 2. 职责边界

| 层级 | 负责 | 不负责 |
| --- | --- | --- |
| **Web Shell 宿主** | Next 路由骨架；`module-list.json`；全站导航（`src/shell/sitemap.yaml`）；装配触发；挂载 Runtime / 模块 API 路由；全局 Layout、皮肤、会话扩展 | 维护各业务模块 YAML 源码与 mock 数据实现 |
| **`@pactor-app/shell` 包** | `AppShell` / `PactorShellHost`；`assembleModules` / `validateModules`；`createRuntimeHandlers`；`createModuleDispatcher`；装配产物类型与默认壳站点 | 具体业务模块内容 |
| **UI npm 模块** | `pactor.module.json`、`manifest.json`、页面 DSL、sitemap、扩展组件/Actions、模块 `public` 资源、可选 `module/server.ts` | 生产环境独立对外服务 |
| **`pactor module *`（module-pack）** | 从模块工程收集 YAML、改写 URL/API、esbuild client/server、产出 `dist-module/` | Shell 侧合并菜单与路由 |

### 两种「路由」

| 概念 | 示例 | 用途 |
| --- | --- | --- |
| **HTTP URL** | `/general-app/system/roles` | 浏览器地址栏；由装配生成的 `routes.json` + Next catch-all 校验 |
| **globalPageId** | `pactor-app-general-app:roles` | DSL Runtime、`/api/runtime/pages/{id}`；规则 `moduleId:pageId` |

二者在装配阶段建立映射，**不**把 `dsl/foo.yaml` 文件路径暴露为公共 URL。

---

## 3. 前端模块化设计

### 3.1 拓扑（推荐：apps-shell）

```text
apps-shell-starter/
  web-shell/                    # 宿主 :9020
    src/shell/sitemap.yaml      # 全站菜单 → globalPageId
    src/modules/module-list.json
    .generated/pactor/          # 装配产出（勿手改）
    public/modules/             # 模块静态资源（含 i18n）
  pactor-apps/
    general-app/                # 示例：DSL + client + server + i18n
    data-analysis/              # 纯 DSL 模块
    product-center/
```

也可采用 **双模式 next-app**：单仓库既 `next dev` 独立运行，又 `pack:module` 装进 Shell（见 skill 内 `dual-mode-next-app.md`）。

### 3.2 显式模块清单

只装配 `module-list.json` 里 **`enabled: true`** 的包。装配器通过 `require.resolve('<package>/manifest')` 定位已安装包，**禁止**运行时扫描整个 `node_modules`。

### 3.3 双轨菜单

- **Shell 导航**：宿主 `src/shell/sitemap.yaml` 定义一级菜单，`pageId` 写 `"<moduleId>:<pageId>"`。
- **模块 sitemap**：模块内 `sitemap.yaml` / `sitemap.module.yaml` 描述页面相对路径；装配时拼接 `basePath` 得到公开 URL。
- **`menuMode: "hidden"`**（样板默认）：模块菜单不并入 Shell 侧栏，仅保留隐藏页（如详情）；导航完全由 Shell 控制。

### 3.4 Client 边界（扩展组件 / Actions）

- 自定义组件 **不会** 在浏览器按 YAML 动态 `import`。
- 路径：**模块 `module/client.ts` → esbuild → tgz → 装配生成 `client-registry.ts` 静态 import → `PactorShellHost` 合并 → `SitemapApp` 按 DSL `type` 查找**。
- React / Pactor / Next 在 client bundle 中为 **external**，由 Shell 提供 **peer 单例**；禁止模块再初始化全局 Router 或覆盖 Shell Theme/Auth Context。

### 3.5 Server 边界（业务 API）

- 模块在 `module/server.ts` 导出 **`handlers`**：键为逻辑路径 `/api/...`（非 `/api/modules/...`）。
- 打包阶段将 DSL 中命中 `apiPrefixes` 的 URL 改写为 `/api/modules/<moduleId>/...`。
- Shell 单一 catch-all：`/api/modules/[moduleId]/[[...path]]`，由 `createModuleDispatcher` 按 `server-registry.ts` 分发。

### 3.6 适配层隔离

业务模块依赖 **`pactor-app`** 与自身 DSL，**不**依赖 Shell 宿主私有路径；对接 Shell 的唯一约定是 **Manifest V1 + npm exports** 与装配索引。

---

## 4. 模块化打包

工具链：**`@pactor-app/module-pack`**（API）+ **`pactor module *`**（`@pactor-app/cli`）。

### 4.1 双流水线（必须分离）

| 流水线 | 命令 | 产物 | 说明 |
| --- | --- | --- | --- |
| 独立应用 | `next build` | `.next/` | 模块工程本地演示、联调 |
| 模块交付 | `pactor module build` | `dist-module/` | Shell 可安装的 npm 包内容 |

`app/`、`.next/` **不得**进入模块 `files` 发布目录。

### 4.2 工程要点

```text
pactor.module.json          # id、basePath、yamlRoot、sitemap、clientEntry、serverEntry、apiPrefixes…
module/client.ts            # export const extensions = { components, actions, messages }
module/server.ts            # 可选，export const handlers = { … }
src/backend/pages/yaml/     # 页面 DSL（或工程约定路径）
public/i18n/                # 页面语言包（可选）
```

常用脚本：

```bash
pnpm build:module      # pactor module build
pnpm validate:module   # pactor module validate
pnpm pack:module       # build + npm pack（apps-shell 常用 --no-bump）
```

### 4.3 `dist-module/` 与 Manifest V1

构建流水线（摘要）：收集 YAML → 展开 sitemap `$include` → `transformSitemap`（target profile）→ `basePath` / `apiPrefixes` 改写 → esbuild client → 可选 Tailwind → 可选 server bundle → 写入 `dist-module/`。

`package.json` 至少导出：

```json
{
  "files": ["dist-module"],
  "exports": {
    "./manifest": "./dist-module/manifest.json",
    "./client": "./dist-module/client/index.js",
    "./styles.css": "./dist-module/client/index.css",
    "./server": "./dist-module/server/index.mjs"
  }
}
```

`manifest.json`（schemaVersion `1`）核心字段：`id`、`version`、`basePath`、`dslRoot`、`sitemap`、`assetsRoot`、`clientEntry`、`styles`、`serverEntry`、`apiPrefixes` 等。含 server 时 target 须为 **`innospots-web-shell@3`**。

细节见 [module-pack-contract.md](../.cursor/skills/pactor-module/references/module-pack-contract.md)。

---

## 5. Shell 端集成（如何实现）

### 5.1 依赖与脚本

在宿主 `package.json` 中：

- 依赖 `@pactor-app/shell`、`pactor-app`、`@pactor-app/theme` 等（版本与模块 `peerDependencies` 对齐）。
- 业务模块：`"general-app": "file:../pactor-apps/general-app/general-app-0.1.0.tgz"` 或 registry 版本。
- 脚本通常包含：`assemble:modules` → `pactor-shell assemble`；`validate:modules`；`build` 顺序为 **assemble → validate → next build**。

Next 配置可使用 `withShell()`（`@pactor-app/shell/next`）处理 `transpilePackages` 等胶水。

### 5.2 配置三步

1. **`src/modules/module-list.json`** — 启停模块、`menuMode`、`access`、可选覆盖 `basePath`。
2. **`src/shell/sitemap.yaml`** — 全站菜单与 Shell 自带页面；菜单项 `pageId: "<moduleId>:<pageId>"`。
3. **`pnpm install` + `pnpm assemble:modules`** — 生成 `.generated/pactor` 与 `public/modules`。

模块源码变更后：**`pack:module` → 宿主 `pnpm install` → `assemble:modules`**（`pnpm dev` 不会自动 re-assemble）。

### 5.3 Next 路由挂载（宿主样板）

| 路由 | 作用 |
| --- | --- |
| `app/(workspace)/layout.tsx` | `import "@generated/pactor/module-styles"`；挂载 `WorkspaceShell` |
| `app/(workspace)/[...slug]/page.tsx` | `resolvePublicPath` 校验 URL 是否存在于 `routes.json` |
| `app/api/runtime/bootstrap/route.ts` | `createRuntimeHandlers({ resolveUser, cookies })` |
| `app/api/runtime/pages/[pageId]/route.ts` | `getRuntimePage` + 模块 i18n 本地化（lazy 页） |
| `app/api/modules/[moduleId]/[[...path]]/route.ts` | `createModuleDispatcher(moduleServers)` |

客户端核心（约 20 行）：

```tsx
import { AppShell, PactorShellHost } from "@pactor-app/shell/client";
import { moduleExtensions } from "@generated/pactor/client-registry";

export function WorkspaceShell({ locale }: { locale: string }) {
  return (
    <AppShell
      menu={{ mode: "sitemap" }}
      renderSubApp={() => (
        <PactorShellHost extensions={moduleExtensions} locale={locale} />
      )}
    />
  );
}
```

完整文件见 [`starters/apps-shell-starter/web-shell/src/frontend/WorkspaceShell.tsx`](../starters/apps-shell-starter/web-shell/src/frontend/WorkspaceShell.tsx)。

### 5.4 `@pactor-app/shell` 包出口

| 出口 | 用途 |
| --- | --- |
| `@pactor-app/shell` / `./client` | `AppShell`、`PactorShellHost`、扩展合并工具 |
| `@pactor-app/shell/server` | `getRuntimePage`、`resolvePublicPath`、`createModuleDispatcher`、类型 |
| `@pactor-app/shell/server/routes` | `createRuntimeHandlers` 工厂 |
| `@pactor-app/shell/next` | `withShell` |
| `@pactor-app/shell/styles.css` | 外壳基础样式 |
| CLI `pactor-shell` | `assemble`、`validate`、`theme sync|check` |

实现位置：[`packages/shell/src`](../packages/shell/src)。

---

## 6. 模块间资源隔离

隔离靠 **命名空间 + 版本化目录 + 装配索引**，而不是 iframe 或微前端运行时沙箱。

| 资源类型 | 隔离机制 | 冲突处理 |
| --- | --- | --- |
| **页面身份** | `globalPageId = moduleId:pageId` | 装配校验禁止重复 |
| **HTTP 路径** | `basePath` + 模块内相对 `path`；全局 URL 唯一性校验 | 碰撞则 assemble 失败 |
| **静态文件** | `public/modules/<moduleId>/<semver>/...` | 按模块与版本分目录；禁用模块在 assemble 时从 `public/modules` 清除 |
| **页面 DSL** | `.generated/pactor/dsl/<moduleId>/<pageId>.yaml` | 与模块 id 分目录 |
| **业务 API** | 公开前缀 `/api/modules/<moduleId>/`；handler 表按 moduleId 分桶 | `apiPrefixes` 禁止占用 `/api/runtime`、`/api/modules` |
| **扩展组件 / Actions** | 短名全局注册 + 命名空间键 `moduleId/ComponentName` | 重名时先注册者占短名，后者 `console.warn` 并保留命名空间键 |
| **客户端文案 `t()`** | 各模块 `extensions.messages` 按 locale 合并 | 同 key 不同文案时 warn，以后装配模块为准 |
| **服务端页面 i18n** | 每模块独立 `public/modules/.../i18n/<locale>/app.yaml` | 按 `globalPageId` 前缀选模块语言包，不交叉读取 |
| **CSS** | 模块样式经独立 `package/styles.css` import；推荐局部类名 / CSS Modules | 全局 reset 与主题由 Shell 统一；避免模块覆盖 `:root` 令牌 |

### 6.1 尚未完全自动化的边界（实现缺口）

- 装配 **不会** 重写 YAML 内写的 `/next.svg` 等为 `/modules/<id>/<version>/...`；静态引用应直接使用版本化 URL 或放在 DSL 可解析路径。
- 组件/动作重名目前为 **运行时告警**，构建期硬失败策略待完善。

---

## 7. Shell 如何获取各模块资源

装配完成后，宿主通过 **生成物 + npm 包 exports** 在构建期与运行期解析资源。

### 7.1 装配产出一览

| 路径 | 内容 |
| --- | --- |
| `.generated/pactor/assembly.json` | 模块列表、路由总表 |
| `.generated/pactor/routes.json` | HTTP 路由索引（`resolvePublicPath`） |
| `.generated/pactor/pages.json` | `globalPageId`、`dslRef`、`lazy`、`permission`… |
| `.generated/pactor/menus.json` | 合并后的菜单树 |
| `.generated/pactor/sitemap-meta.json` | 默认 layout、auth、`layouts` 合并结果 |
| `.generated/pactor/dsl/<moduleId>/*.yaml` | 页面 DSL 副本 |
| `.generated/pactor/client-registry.ts` | 对各包 `import { extensions } from "<package>/client"` |
| `.generated/pactor/module-styles.ts` | 对各包 `import "<package>/styles.css"` |
| `.generated/pactor/server-registry.ts` | 对各包 `import { handlers } from "<package>/server"` |
| `public/modules/<moduleId>/<version>/` | `manifest.assetsRoot` 复制结果（含 `i18n/`） |

装配入口：`packages/shell/src/assemble/assemble.ts` 的 `assembleModules()`。

### 7.2 按资源类型的消费链

```mermaid
flowchart LR
  subgraph build [构建期]
    ML[module-list.json]
    TGZ[npm 包 manifest/client/server]
    ASM[assembleModules]
    ML --> ASM
    TGZ --> ASM
    ASM --> GEN[.generated/pactor]
    ASM --> PUB[public/modules]
  end
  subgraph runtime [运行期]
    GEN --> RT[Runtime API]
    PUB --> I18N[页面 i18n 本地化]
    REG[client-registry] --> HOST[PactorShellHost]
    RT --> HOST
    I18N --> RT
    SRV[server-registry] --> API["/api/modules/*"]
  end
```

| 资源 | 模块侧产出 | Shell 获取方式 | 运行时使用方 |
| --- | --- | --- | --- |
| **页面 DSL（lazy）** | `dist-module/dsl/` | assemble 复制 → `pages.json.dslRef` → `readGeneratedDsl` | `GET /api/runtime/pages/{globalPageId}` |
| **页面 DSL（非 lazy）** | 同上 | 同上，bootstrap 内联 `pageDsl` | `GET /api/runtime/bootstrap` |
| **Sitemap / 菜单** | 模块 sitemap + Shell sitemap | 合并写入 `menus.json`、`sitemap-meta.json` | bootstrap |
| **自定义组件 / Actions** | `dist-module/client/index.js` | `client-registry` 静态 import | `PactorShellHost` → `mergeModule*` → `SitemapApp` |
| **表达式文案 `t()`** | `extensions.messages` in client | 同上，按 `locale` 合并 | `SitemapApp` / `useI18n` |
| **$i18n 页面文案** | `public/i18n` → `assets/i18n` → `public/modules/.../i18n` | 页面 API 扫描 `public/modules`，`YamlMessageProvider` | `localizePageDsl`（见宿主 `pages/[pageId]/route.ts`） |
| **fields.json** | 模块 `i18n/fields.json` | 同上目录，启动时合并进 `TranslatableFieldRegistry` | 页面本地化 |
| **模块 CSS** | `dist-module/client/index.css` | `module-styles.ts` + manifest `styles` | Next layout import |
| **图片 / 字体等** | `assetsRoot` | 复制到 `public/modules/<id>/<ver>/` | 浏览器请求 `/modules/<id>/<ver>/file` |
| **业务 API** | `dist-module/server/index.mjs` | `server-registry` + `servers.json` | `createModuleDispatcher` |

### 7.3 溯源路径（排障）

```text
浏览器 URL
  → routes.json（publicPath）
  → pages.json（globalPageId、dslRef）
  → .generated/pactor/dsl/<moduleId>/<pageId>.yaml

模块源码
  → pactor.module.json（id、basePath）
  → sitemap.yaml → src/backend/pages/yaml/**/<pageId>.yaml
  → pnpm pack:module → node_modules/<pkg>/dist-module/
```

---

## 8. 运行期 API 摘要

| 端点 | 说明 |
| --- | --- |
| `GET /api/runtime/bootstrap` | 菜单、布局、非 lazy 页面 DSL、会话裁剪后的可见页 |
| `GET /api/runtime/pages/{globalPageId}` | lazy 页面 DSL；模块页可走 i18n 本地化 |
| `GET /api/runtime/fragments/{id}` | 占位（`fragments.json` 当前为空） |
| `GET|POST|… /api/modules/{moduleId}/*` | 模块 server handlers；逻辑路径还原为 `/api/...` |

鉴权：**菜单过滤仅影响 UI**；页面 API 与业务 API 均须在服务端校验会话与权限；`pageId` 不是授权凭证。

---

## 9. 标准工作流（ checklist ）

**模块工程**

1. `pactor module init`（按需 `--server`）
2. 维护 DSL、`module/client.ts`（含 `messages`）、可选 `module/server.ts`
3. `pnpm pack:module`

**Shell 宿主**

1. `package.json` 引用 tgz / 版本号
2. `module-list.json` + `src/shell/sitemap.yaml`
3. `pnpm assemble:modules` && `pnpm validate:modules`
4. `pnpm dev` / `pnpm build`
5. 确认 layout 已 import `@generated/pactor/module-styles` 与 `PactorShellHost` 使用 `@generated/pactor/client-registry`

**生产构建顺序**：`assemble:modules` → `validate:modules` → `next build`。镜像须包含 `.generated/pactor` 与 `public/modules`。

---

## 10. 相关包与代码索引

| 主题 | 位置 |
| --- | --- |
| 装配实现 | [`packages/shell/src/assemble/assemble.ts`](../packages/shell/src/assemble/assemble.ts) |
| 扩展合并 / 隔离 | [`packages/shell/src/client/register-extensions.ts`](../packages/shell/src/client/register-extensions.ts) |
| 模块 API 分发 | [`packages/shell/src/server/module-dispatch.ts`](../packages/shell/src/server/module-dispatch.ts) |
| 页面 Runtime | [`packages/shell/src/server/pages.ts`](../packages/shell/src/server/pages.ts) |
| 模块打包 | [`packages/module-pack`](../packages/module-pack) |
| 宿主 API 与 i18n 示例 | [`starters/apps-shell-starter/web-shell/src/app/api`](../starters/apps-shell-starter/web-shell/src/app/api) |