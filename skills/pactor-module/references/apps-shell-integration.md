# apps-shell：宿主装配与模块接入

**样板**：`starters/apps-shell-starter`（`web-shell/` + `pactor-apps/*`）。

## 拓扑

```text
apps-shell-starter/
  web-shell/                 # 统一宿主 :9020
    src/app/                 # Next 路由 + runtime/modules API
    src/frontend/            # WorkspaceShell
    src/backend/             # 演示会话 / CORS
    src/shell/sitemap.yaml   # 全量导航 → globalPageId
    src/modules/module-list.json
    .generated/pactor/       # 装配产出（勿手改）
  pactor-apps/
    general-app/             # 完整示例 :8030（server entry + i18n）
    data-analysis/           # 纯 DSL :8021
    product-center/          # 纯 DSL :8022
```

## 标准工作流

```bash
# 1. 各模块
cd pactor-apps/<name> && pnpm install && pnpm pack:module

# 2. 宿主（file: 或 registry tgz）
cd web-shell && pnpm install && pnpm assemble:modules && pnpm dev
```

模块源码变更后：**重跑 `pack:module`** → Shell **`pnpm install --force && pnpm assemble:modules`**。

## Shell `sitemap.yaml`

- 菜单项 **`pageId`**：`"<moduleId>:<pageId>"`（与 `pactor.module.json` 的 `id` 一致）
- **`path`**：通常对应模块 `basePath` 或具体页 path（含 basePath 前缀后由运行时解析）
- 当前样板在 **`module-list.json`** 为全部模块设 **`menuMode: "hidden"`**：模块菜单只保留隐藏路由，导航完全由 Shell `sitemap.yaml` 定义


## 页面 i18n（模块资源）

模块页面语言包放在 `public/i18n/<locale>/app.yaml`，自定义组件可翻译字段放 `public/i18n/fields.json`；`pactor module build` 复制到 `dist-module/assets/i18n`，装配后由 Shell 页面端点按 `globalPageId` 的 `moduleId:` 前缀加载。详见 `pactor-dsl/references/internationalization.md` 的「apps-shell 模块的页面语言包」。

## 模块 client 契约（components / actions / messages）

`module/client.ts` 由装配器静态 import，`extensions` 合并进 Shell 运行时：

```ts
import "../src/frontend/styles/starter-pages.css";
import { pactorComponents } from "../src/frontend/components";
import { messages } from "../src/frontend/i18n/messages";

export const extensions = {
  components: pactorComponents,   // 仅 blocks 区块 + 模块本地组件
  actions: {},
  messages,                       // locale → 扁平 key → 文案
};
```

- **`messages` 必需**：页面 DSL 表达式 `t('key')` 在浏览器求值，Shell 的 `PactorShellHost` 按当前 locale 合并各模块 `extensions.messages` 后注入 `SitemapApp`；缺了它页面显示原始 key。`$i18n{}`（服务端本地化）不受影响。
- **组件归属**：`@pactor-app/ui` 内置组件（`PageHeader` / `FilterSelect` / `I18nText`）已由默认注册表提供，不要在模块清单里重复登记；`@pactor-app/blocks` 区块和模块本地组件才需要列出。
- **同一份注册表**：`components/index.ts` 同时供独立运行 `App.tsx` 与模块 `client.ts` 使用，避免两条路径漂移。

## 组件、样式与页面头部

- 组件优先沉淀到包：通用原语 → `@pactor-app/ui`，Nexus 领域区块（`CatalogTree` / `PermissionGrantPanel` / `DictionaryEditor`）→ `@pactor-app/blocks`；模块只保留本业务独有的视图。
- 模块 CSS 只写页面专属类；组件依赖的 Tailwind 工具类必须在包源码中（编译进 `@pactor-app/ui` / `blocks` 的 `styles.css`）。模块 `tailwind.enabled: false` 时，写进模块源码的未编译工具类不会生效。
- 页面统一 `Page` + `PageHeader`：标题 / 可选说明 / 右侧操作区；不自绘 `Header` / `app-topbar`，也不叠加页面级 `Breadcrumb`。新建类按钮统一 `icon: plus`，控件尺寸跟随全局密度。
- 详情页返回链接放在 `PageHeader` 上方（`Button variant: link` + `arrow-left`）；设置类页面可对内容列限宽居中，但页头仍左对齐。
- 页面 padding 交给 `Page`（`p-6`），不要写 `p-0` 或模块自定义 padding 覆盖。

## 主题与皮肤（不要复制 `public/themes`）

预置皮肤由主题包提供 CSS 文本 chunk，Shell 用路由直出，不需要同步副本：

```ts
// web-shell/src/app/themes/[skin]/route.ts
import { createThemeAssetHandler, listThemeSkinNames } from "@pactor-app/shell/server";

export function generateStaticParams() {
  return listThemeSkinNames().map((skin) => ({ skin: `${skin}.css` }));
}
export const dynamic = "force-static";
export const GET = createThemeAssetHandler();
```

- 首屏 `SkinHeadScript` 仍插 `<link href="/themes/<skin>.css">`；构建期 14 套皮肤预渲染为静态响应。
- 水合后的切换由 `@pactor-app/theme` 懒加载 chunk 注入 `<style>`，与首屏链路互斥（成功后移除 link）。
- `public/themes` 只在使用纯静态托管（如 `output: "export"`）时通过 `pactor-shell theme sync` 生成，不作为默认做法。

## `module-list.json`

启停模块、菜单接入模式、访问默认值等（见 web-shell README）。增删模块 **必须** `assemble:modules`。

## 运行时 API（宿主）

| 路径 | 用途 |
| --- | --- |
| `/api/runtime/bootstrap` | 装配后 sitemap / 注册表元数据 |
| `/api/runtime/pages/[pageId]` | lazy 页面 DSL |
| `/api/modules/<moduleId>/...` | 模块 server `handlers`（@3） |

客户端：**`PactorShellHost`** + `sitemapSource`（缺省 `/api/runtime/bootstrap`）+ `extensions`（装配生成的 `client-registry`）。

## 新建业务模块（复制样板）

1. 复制 `pactor-apps/general-app`（含 server entry）或 `data-analysis` / `product-center`（纯 DSL）。
2. 改 `package.json` `name`、dev 端口、`pactor.module.json`（`id`、`basePath`、`yamlRoot`）。
3. 替换 `src/backend/pages/yaml`（或工程约定路径）内 DSL。
4. `pnpm pack:module` → web-shell `package.json` 用 `file:../pactor-apps/<name>/<name>-0.1.0.tgz` 或 `pnpm add`。
5. 更新 `module-list.json` + Shell `sitemap.yaml` 菜单项。

## 与双模式 next-app 的关系

- **apps-shell**：宿主 + **多个独立模块仓库/子包**，各模块 **仅** 模块视图（无全站 Next API）。
- **双模式 next-app**：**单包** 既可 `next start` 又可 `pack:module`；装配方式与上相同（安装 tgz → assemble）。

选型见 `pactor-module/SKILL.md` 快速决策。
