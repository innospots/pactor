# @pactor-app/markdown

[Pactor](https://github.com/innospots/pactor) 的 Markdown 模块：安全的 Markdown 渲染器（`MarkdownRenderer`）、Markdown 富文本编辑器（`MarkdownEditor`，基于 [@mdxeditor/editor](https://github.com/mdx-editor/editor)）与 DSL Markdown 组件适配（`type: Markdown`）。Chat 消息与 Page/Overlay DSL 共用同一渲染器。

## 安装

```bash
npm install @pactor-app/markdown react
# 或
pnpm add @pactor-app/markdown react
```

`react >= 18` 为 peer dependency。开发基准：react-markdown v10（^10.1.0）+ remark-gfm v4（^4.0.1）。

## 安全边界

- **不启用 raw HTML**：基于 react-markdown 的 AST 渲染，Markdown 文本中的原始 HTML（`<script>`、事件属性、任意标签）不会渲染为元素。**切勿引入 `rehype-raw`**——该约定由测试锁定（script / onerror 注入场景）。
- **协议白名单**：链接 href 仅允许 `http:` / `https:` / `mailto:` 与相对路径；图片 src 仅允许 `http:` / `https:` 与相对路径。`javascript:` 等危险协议的链接渲染为纯文本，图片不渲染。
- **外链安全属性**：http(s) 链接自动带 `target="_blank" rel="noreferrer"`。

## 独立使用

```tsx
import { MarkdownRenderer } from '@pactor-app/markdown';

<MarkdownRenderer content={'### 标题\n\n- 列表项\n\n| 表 | 格 |\n| - | - |\n| 1 | 2 |'} />;
```

支持：标题 / 段落 / 粗体 / 斜体 / 有序与无序列表 / GFM 表格与删除线 / 围栏代码块（`<pre><code class="language-xxx">`，供后续语法高亮扩展）与行内代码 / 引用 / 链接 / 图片。容器带基础 class `pactor-markdown`。

## 内置样式

包内置一套可读性优先的排版样式（标题层级、表格斑马纹、代码块、引用、任务列表、KaTeX 溢出动滚等），引入即可生效：

```ts
import '@pactor-app/markdown/styles.css';
```

样式全部作用域在 `.pactor-markdown` 容器内：颜色 / 圆角经 `--pactor-markdown-*` 令牌解析，优先跟随 shadcn 语义令牌（`--foreground` / `--border` / `--primary` 等，暗色主题自动适配），无宿主主题时回退 GitHub 风格配色（跟随系统明暗）。宿主可重定义令牌或以更高优先级规则覆盖（如 `@pactor-app/chat` 的消息流主题）。启用 `math` 时仍需自行引入 `katex/dist/katex.min.css`。

## 编辑器（MarkdownEditor）

受控 Markdown 富文本编辑器，基于 `@mdxeditor/editor`（Lexical 内核），默认带标题 / 列表 / 引用 / 链接 / 表格 / 代码块（CodeMirror）插件与工具栏：

```tsx
import { useState } from 'react';
import { MarkdownEditor } from '@pactor-app/markdown';
import '@mdxeditor/editor/style.css'; // 编辑器自身样式（必需）
import '@pactor-app/markdown/styles.css'; // 容器令牌化外观与列表 / 任务列表样式（聚合样式已含时可省略）

function Demo() {
  const [value, setValue] = useState('# 标题\n\n开始编辑……');
  return <MarkdownEditor value={value} onChange={setValue} />;
}
```

常用 props：`readOnly`（隐藏工具栏）、`toolbar={false}`、`placeholder`、`theme`（`'light' | 'dark'`）、`renderToolbar`（自定义工具栏内容）、`plugins`（追加 MDXEditor 插件）、`editorProps`（透传底层 props）。容器带基础 class `pactor-markdown-editor`。注意：编辑器体积较大且依赖浏览器 DOM API，SSR 场景请动态导入（如 `next/dynamic` 的 `ssr: false`）。

内置「编辑 / 源码 / 预览」切换栏默认显示，两种编辑模式共用同一条标准工具栏：源码态用纯文本域直接编辑 Markdown 源码，点击工具栏按钮（加粗、斜体、下划线、行内代码、列表、链接、表格、代码块等）或 `Block type` 下拉选项（Paragraph / Quote / Heading 1-6）时，在捕获阶段拦截并转为在光标处插入对应 Markdown 源码语法，不触发富文本修改（无选区时插入成对标记且光标居中，如加粗 `****`；有选区时包裹为 `**选中**`；下划线为 `<u></u>`；行前缀类按钮再次点击可取消前缀），切回编辑或预览时自动同步最新源码；预览态复用 `MarkdownRenderer` 渲染当前 Markdown 并隐藏工具栏（保留编辑器实例与撤销栈）。样式随 `styles.css` 提供。可用 `previewToggle={false}` 隐藏切换栏；`mode`（受控）/ `defaultMode`（非受控默认 `'edit'`）取 `'edit' | 'source' | 'preview'`，`onModeChange(mode)` 回调切换后的模式，`editLabel` / `sourceLabel` / `previewLabel` 自定义页签文案（缺省取 i18n 词条 `pactor.markdownEditor.mode.*`，zh-CN 下分别为 `'编辑'` / `'源码'` / `'预览'`，en-US 下为 `'Edit'` / `'Source'` / `'Preview'`）。

### 国际化（i18n）

`MarkdownEditor` 遵循 Pactor 内置组件的 i18n 约定：内部通过 `@pactor-app/runtime` 的 `useI18n()` 获取当前 `locale` 与 `t()`，内置词条 key 为 `pactor.markdownEditor.*`（含页签、源码文本域 aria-label、链接/表格插入模板文字，以及 MDX 工具栏按钮、块类型下拉等词条）。这些默认词条已内置于 runtime 的 `zh-CN` / `en-US` 默认文案表，因此：

- 在 `createPactorApplication` 创建的应用（含 DSL `type: MarkdownEditor`）中，`I18nContextProvider` 由应用外壳自动提供，`locale` 与 `setLocale` 切换会驱动编辑器文案与 MDX 工具栏文案同步切换（内部按 locale 重建编辑器内核并保留当前内容）；服务端或 bootstrap 下发的 `messages` 可覆盖任意 `pactor.markdownEditor.*` key。
- 未包裹 `I18nContextProvider` 的独立 React 用法回退内置 `zh-CN` 词条；也可自行用 `<I18nContextProvider value={createI18nContext({ locale: 'en-US', messages: {...} })}>` 包裹指定语言。
- `editLabel` / `sourceLabel` / `previewLabel` 显式传入时优先于词条；源码模式下工具栏按钮匹配按当前 `t` 解析出的本地化 label 匹配，覆盖自定义词条后源码插入语法仍然有效。
- 覆盖示例：`messages: { 'pactor.markdownEditor.mode.edit': '撰写', 'pactor.markdownEditor.blockType.placeholder': '段落类型' }`。

`value` 为受控语义：用户输入经 `onChange` 回流不重复导入（光标不跳动）；外部变更（如 DSL state 回写）经 `setMarkdown` 同步进编辑器。

明暗模式：`theme` 缺省跟随 `documentElement` 上的 `data-pactor-theme`（pactor 换肤约定）并监听其变化自动切换，也可显式传 `'light' | 'dark'` 固定。主题 class 会同时应用到编辑根节点与 portal 弹层的 `.mdxeditor-popup-container`（工具栏下拉、链接弹层），且原地切换、不重建弹层容器——打开中的下拉不会因换肤丢失；容器上还带 `data-theme` 属性便于宿主样式覆盖。

## DSL 使用

```tsx
import { createPageRuntime, PageRuntimeView } from '@pactor-app/runtime';
import { registerMarkdownComponents } from '@pactor-app/markdown';

const runtime = createPageRuntime(pageDsl);
registerMarkdownComponents(runtime.context.components); // 注册 DSL 类型 'Markdown'

await runtime.initialized;
<PageRuntimeView runtime={runtime} />;
```

```yaml
type: Markdown
props:
  content: '当前筛选：**${state.keyword}**'
```

`props.content` 中的表达式（`${data.xxx}` 等）由 Renderer 在下发前解析，组件拿到的已是最终文本。Chat 的 Safe Registry 场景可复用同一 `registerMarkdownComponents`。

`registerMarkdownComponents` 同时注册 `MarkdownEditor`（编辑器 DSL 类型）。`props.value` 支持表达式，`events.onChange` 的事件对象为新的 Markdown 字符串（`${event}`），典型写法是写回同一 state 形成受控回路：

```yaml
type: MarkdownEditor
props:
  value: '${state.draft}'
events:
  onChange:
    - action: setState
      params:
        draft: '${event}'
```

支持 props：`value` / `placeholder` / `readOnly` / `toolbar` / `autoFocus` / `previewToggle` / `mode` / `defaultMode` / `editLabel` / `sourceLabel` / `previewLabel` / `theme` / `className` / `style`；`events.onModeChange` 的 `${event}` 为 `'edit'`、`'source'` 或 `'preview'`。页签与工具栏文案同样默认走框架 i18n。`theme` 与组件用法一致：缺省跟随 `data-pactor-theme`，也可在 YAML 中写 `theme: dark` 固定。注意：编辑器依赖浏览器 DOM API、`@mdxeditor/editor/style.css` 与 `@pactor-app/markdown/styles.css`（或含它的聚合样式），仅适合 Page DSL（浏览器页面），不要注册进 Chat 的 Safe Registry。

## 文档

完整文档见 <https://github.com/innospots/pactor/tree/main/docs>（`pnpm docs:dev` 本地启动文档站）。

## License

[MIT](../../LICENSE)
