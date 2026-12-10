/**
 * 皮肤令牌元数据：驱动 TokenEditor 的分组渲染与输入控件选型。
 *
 * 清单与 `packages/ui/src/styles.css` 的 `:root` 自定义属性一一对应，
 * 由 tests/tokens.test.ts 做双向比对防漂移（新增/删除令牌需同步本文件）。
 *
 * 类型语义（仅决定编辑器控件形态）：
 * - color  → 原生 `<input type="color">` 取色器 + hex 文本框
 * - length → 文本输入（尺寸 / 圆角 / 阴影等 CSS 值）
 * - font   → 文本输入（字体族）
 * - image  → 文本输入（背景图 / 渐变，默认 none）
 */

export type TokenType = 'color' | 'length' | 'font' | 'image';

/** 数值型令牌（长度单位 px/rem）的滑杆范围 */
export interface SliderRange {
  min: number;
  max: number;
  step: number;
}

/** Radio 档位选项（令牌值为离散档位时使用） */
export interface RadioOption {
  label: string;
  value: string;
}

export interface TokenMeta {
  /** 令牌名（含 -- 前缀），与 styles.css 的 :root 声明一致 */
  name: string;
  type: TokenType;
  /** 用途说明（编辑器内展示） */
  description: string;
  /** styles.css 中的默认值（展示参考；编辑初始值为空=不覆盖） */
  defaultValue: string;
  /** 数值型令牌提供滑杆调节（长度单位 px/rem）；无则仅文本输入 */
  slider?: SliderRange;
  /** 离散档位令牌提供 Radio 切换（与文本输入并存，值匹配时高亮） */
  radio?: RadioOption[];
  /** 派生令牌：默认由其它令牌 calc 派生，编辑器中只读展示（仍可被皮肤 CSS 单独覆盖） */
  derived?: boolean;
}

export interface TokenGroup {
  key: string;
  title: string;
  tokens: TokenMeta[];
}

export const TOKEN_GROUPS: TokenGroup[] = [
  {
    key: 'color',
    title: '颜色',
    tokens: [
      { name: '--background', type: 'color', description: '页面背景（纯色）', defaultValue: 'oklch(1 0 0)' },
      { name: '--foreground', type: 'color', description: '主文字颜色', defaultValue: 'oklch(0.145 0 0)' },
      { name: '--card', type: 'color', description: '卡片表面背景', defaultValue: 'oklch(1 0 0)' },
      { name: '--card-foreground', type: 'color', description: '卡片上的文字', defaultValue: 'oklch(0.145 0 0)' },
      { name: '--popover', type: 'color', description: '浮起表面（弹层 / 下拉 / Toast）', defaultValue: 'oklch(1 0 0)' },
      { name: '--popover-foreground', type: 'color', description: '浮起表面上的文字', defaultValue: 'oklch(0.145 0 0)' },
      { name: '--primary', type: 'color', description: '主色实体（主按钮、激活态）', defaultValue: 'oklch(0.205 0 0)' },
      { name: '--primary-foreground', type: 'color', description: '主色上的文字', defaultValue: 'oklch(0.985 0 0)' },
      { name: '--secondary', type: 'color', description: '次级表面', defaultValue: 'oklch(0.97 0 0)' },
      { name: '--secondary-foreground', type: 'color', description: '次级表面上的文字', defaultValue: 'oklch(0.205 0 0)' },
      { name: '--accent', type: 'color', description: '强调底（选中、悬浮）', defaultValue: 'oklch(0.97 0 0)' },
      { name: '--accent-foreground', type: 'color', description: '强调底上的文字', defaultValue: 'oklch(0.205 0 0)' },
      { name: '--muted', type: 'color', description: '弱背景（表头、悬浮态）', defaultValue: 'oklch(0.97 0 0)' },
      { name: '--muted-foreground', type: 'color', description: '次级文字', defaultValue: 'oklch(0.556 0 0)' },
      { name: '--destructive', type: 'color', description: '危险语义（error / danger）', defaultValue: 'oklch(0.577 0.245 27.325)' },
      { name: '--destructive-foreground', type: 'color', description: '危险色上的文字', defaultValue: 'oklch(0.985 0 0)' },
      { name: '--success', type: 'color', description: '成功语义（Alert 四态）', defaultValue: 'oklch(0.696 0.17 162.48)' },
      { name: '--warning', type: 'color', description: '警告语义（Alert 四态）', defaultValue: 'oklch(0.769 0.188 70.08)' },
      { name: '--info', type: 'color', description: '信息语义（Alert 四态）', defaultValue: 'oklch(0.623 0.214 259.815)' },
      { name: '--alert-destructive-fg', type: 'color', description: 'Alert 危险文字色（语义色派生，白底 AA）', defaultValue: 'color-mix(in oklab, var(--destructive) 85%, black)', derived: true },
      { name: '--alert-success-fg', type: 'color', description: 'Alert 成功文字色（语义色派生，白底 AA）', defaultValue: 'color-mix(in oklab, var(--success) 72%, black)', derived: true },
      { name: '--alert-warning-fg', type: 'color', description: 'Alert 警告文字色（语义色派生，白底 AA）', defaultValue: 'color-mix(in oklab, var(--warning) 62%, black)', derived: true },
      { name: '--alert-info-fg', type: 'color', description: 'Alert 信息文字色（语义色派生，白底 AA）', defaultValue: 'color-mix(in oklab, var(--info) 80%, black)', derived: true },
      { name: '--border', type: 'color', description: '常规边框', defaultValue: 'oklch(0.922 0 0)' },
      { name: '--input', type: 'color', description: '输入控件边框', defaultValue: 'oklch(0.922 0 0)' },
      { name: '--ring', type: 'color', description: '焦点环颜色', defaultValue: 'oklch(0.708 0 0)' },
      { name: '--chart-1', type: 'color', description: '图表色 1', defaultValue: 'oklch(0.646 0.222 41.116)' },
      { name: '--chart-2', type: 'color', description: '图表色 2', defaultValue: 'oklch(0.6 0.118 184.704)' },
      { name: '--chart-3', type: 'color', description: '图表色 3', defaultValue: 'oklch(0.398 0.07 227.392)' },
      { name: '--chart-4', type: 'color', description: '图表色 4', defaultValue: 'oklch(0.828 0.189 84.429)' },
      { name: '--chart-5', type: 'color', description: '图表色 5', defaultValue: 'oklch(0.769 0.188 70.08)' },
      { name: '--sidebar', type: 'color', description: '侧栏表面', defaultValue: 'var(--card)' },
      { name: '--sidebar-foreground', type: 'color', description: '侧栏文字', defaultValue: 'var(--card-foreground)' },
      { name: '--sidebar-primary', type: 'color', description: '侧栏主色', defaultValue: 'var(--primary)' },
      { name: '--sidebar-primary-foreground', type: 'color', description: '侧栏主色文字', defaultValue: 'var(--primary-foreground)' },
      { name: '--sidebar-accent', type: 'color', description: '侧栏强调底', defaultValue: 'var(--accent)' },
      { name: '--sidebar-accent-foreground', type: 'color', description: '侧栏强调文字', defaultValue: 'var(--accent-foreground)' },
      { name: '--sidebar-border', type: 'color', description: '侧栏边框', defaultValue: 'var(--border)' },
      { name: '--sidebar-ring', type: 'color', description: '侧栏焦点环', defaultValue: 'var(--ring)' },
      { name: '--input-background', type: 'color', description: '输入控件表面背景', defaultValue: 'var(--card)' },
      { name: '--input-foreground', type: 'color', description: '输入控件表面文字', defaultValue: 'var(--card-foreground)' },
      { name: '--switch-track', type: 'color', description: 'Switch 轨道', defaultValue: 'var(--input)' },
      { name: '--switch-track-checked', type: 'color', description: 'Switch 轨道（选中）', defaultValue: 'var(--primary)' },
      { name: '--switch-thumb', type: 'color', description: 'Switch 滑块', defaultValue: 'var(--card)' },
      { name: '--slider-track', type: 'color', description: 'Slider 轨道', defaultValue: 'var(--muted)' },
      { name: '--slider-range', type: 'color', description: 'Slider 已选进度', defaultValue: 'var(--primary)' },
      { name: '--slider-thumb', type: 'color', description: 'Slider 滑块', defaultValue: 'var(--card)' },
      { name: '--radio-border', type: 'color', description: 'Radio 圆圈边框', defaultValue: 'var(--input)' },
      { name: '--radio-checked', type: 'color', description: 'Radio 选中圆点', defaultValue: 'var(--primary)' },
      { name: '--progress-track', type: 'color', description: 'Progress 轨道', defaultValue: 'var(--muted)' },
      { name: '--progress-indicator', type: 'color', description: 'Progress 进度条', defaultValue: 'var(--primary)' },
      { name: '--pagination-active-background', type: 'color', description: '当前页背景', defaultValue: 'var(--card)' },
      { name: '--pagination-active-border', type: 'color', description: '当前页边框', defaultValue: 'var(--border)' },
      { name: '--menu-hover-background', type: 'color', description: '菜单 hover 背景', defaultValue: 'var(--accent)' },
      { name: '--menu-hover-foreground', type: 'color', description: '菜单 hover 文字', defaultValue: 'var(--accent-foreground)' },
      { name: '--menu-active-background', type: 'color', description: '菜单选中背景', defaultValue: 'var(--accent)' },
      { name: '--menu-active-foreground', type: 'color', description: '菜单选中文字', defaultValue: 'var(--accent-foreground)' },
      { name: '--bubble-background', type: 'color', description: '气泡背景（tinted）', defaultValue: 'oklch(from var(--primary) 0.93 calc(c * 0.4) h)' },
      { name: '--bubble-hover-background', type: 'color', description: '气泡 hover（tinted）', defaultValue: 'oklch(from var(--primary) 0.88 calc(c * 0.5) h)' },
      { name: '--calendar-day-hover-background', type: 'color', description: '日历 hover 背景', defaultValue: 'var(--accent)' },
      { name: '--calendar-day-hover-foreground', type: 'color', description: '日历 hover 文字', defaultValue: 'var(--accent-foreground)' },
      { name: '--calendar-selected-background', type: 'color', description: '日历选中日背景', defaultValue: 'var(--primary)' },
      { name: '--calendar-selected-foreground', type: 'color', description: '日历选中日文字', defaultValue: 'var(--primary-foreground)' },
      { name: '--calendar-today-background', type: 'color', description: '日历今日背景', defaultValue: 'var(--accent)' },
      { name: '--calendar-today-foreground', type: 'color', description: '日历今日文字', defaultValue: 'var(--accent-foreground)' },
      { name: '--calendar-today-border', type: 'color', description: '日历今日边框', defaultValue: 'var(--primary)' },
      { name: '--calendar-range-background', type: 'color', description: '日历范围中间日背景', defaultValue: 'var(--accent)' },
      { name: '--calendar-range-foreground', type: 'color', description: '日历范围中间日文字', defaultValue: 'var(--accent-foreground)' },
    ],
  },
  {
    key: 'size',
    title: '尺寸',
    tokens: [
      { name: '--radius', type: 'length', description: '圆角基准（sm/md/lg/xl… 由其乘法派生）', defaultValue: '0.625rem', slider: { min: 0, max: 2, step: 0.125 } },
      { name: '--flex-gap', type: 'length', description: 'Flex 间距基准（sm/md/lg 档位按比例派生）', defaultValue: '12px', radio: [
        { label: '紧凑', value: '8px' },
        { label: '标准', value: '12px' },
        { label: '宽松', value: '16px' },
      ] },
      { name: '--flex-gap-sm', type: 'length', description: 'Flex gap=small 档位（默认 ×0.67 派生）', defaultValue: 'calc(var(--flex-gap) * 0.67)', derived: true },
      { name: '--flex-gap-md', type: 'length', description: 'Flex gap=middle 档位（默认 ×1.33 派生）', defaultValue: 'calc(var(--flex-gap) * 1.33)', derived: true },
      { name: '--flex-gap-lg', type: 'length', description: 'Flex gap=large 档位（默认 ×2 派生）', defaultValue: 'calc(var(--flex-gap) * 2)', derived: true },
      { name: '--grid-gap', type: 'length', description: 'Grid 未指定 gap 时的默认栏间距', defaultValue: '16px', slider: { min: 0, max: 48, step: 1 } },
      { name: '--pagination-active-radius', type: 'length', description: 'Pagination 当前页圆角', defaultValue: 'calc(var(--radius) * 0.8)' },
      { name: '--sidebar-width', type: 'length', description: 'Sidebar 展开宽度（桌面端）', defaultValue: '16rem', slider: { min: 12, max: 24, step: 0.5 } },
      { name: '--sidebar-width-icon', type: 'length', description: 'Sidebar 折叠后的 icon rail 宽度', defaultValue: '3rem', slider: { min: 2, max: 5, step: 0.25 } },
      { name: '--pactor-chat-rail-width', type: 'length', description: 'AI 会话侧栏（chat rail）展开宽度', defaultValue: '40px', slider: { min: 32, max: 64, step: 2 } },
      { name: '--pactor-chat-rail-popover-width', type: 'length', description: '会话侧栏弹出层宽度', defaultValue: '320px', slider: { min: 240, max: 420, step: 8 } },
    ],
  },
  {
    key: 'control-size',
    title: '控件尺寸（全局密度 default 档）',
    tokens: [
      { name: '--pactor-control-height-xs', type: 'length', description: '控件高度 xs 档（Button xs / icon-xs）', defaultValue: '1.5rem', slider: { min: 1, max: 2, step: 0.125 } },
      { name: '--pactor-control-height-sm', type: 'length', description: '控件高度 sm 档（Button sm、Sidebar 菜单行、Avatar）', defaultValue: '2rem', slider: { min: 1.5, max: 2.5, step: 0.125 } },
      { name: '--pactor-control-height-md', type: 'length', description: '控件高度 md 档（Input / Select / Button 默认、Tabs、Pagination）', defaultValue: '2.25rem', slider: { min: 1.75, max: 3, step: 0.125 } },
      { name: '--pactor-control-height-lg', type: 'length', description: '控件高度 lg 档（Button lg）', defaultValue: '2.5rem', slider: { min: 2, max: 3.5, step: 0.125 } },
      { name: '--pactor-control-text-sm', type: 'length', description: '控件小字号（Button xs/sm、Tabs sm、Badge）', defaultValue: '0.75rem', slider: { min: 0.625, max: 0.875, step: 0.0625 } },
      { name: '--pactor-control-text-md', type: 'length', description: '控件正文字号（Button / Input / Select / 菜单项 / 表格）', defaultValue: '0.875rem', slider: { min: 0.75, max: 1, step: 0.0625 } },
      { name: '--pactor-control-text-lg', type: 'length', description: '控件大字号（表单控件 large 档）', defaultValue: '1rem', slider: { min: 0.875, max: 1.25, step: 0.0625 } },
      { name: '--pactor-control-box', type: 'length', description: 'Checkbox / Radio 控件盒尺寸', defaultValue: '1rem', slider: { min: 0.75, max: 1.25, step: 0.0625 } },
      { name: '--pactor-menu-item-padding-y', type: 'length', description: '菜单项纵向内边距（DropdownMenu / ContextMenu / Menubar 项）', defaultValue: '0.375rem', slider: { min: 0.125, max: 0.75, step: 0.0625 } },
      { name: '--pactor-table-head-height', type: 'length', description: '表格表头行高', defaultValue: '2.5rem', slider: { min: 1.75, max: 3.5, step: 0.125 } },
      { name: '--pactor-table-cell-padding-y', type: 'length', description: '表格单元格纵向内边距（行高由此派生）', defaultValue: '0.5rem', slider: { min: 0.125, max: 1, step: 0.0625 } },
      { name: '--pactor-calendar-day-size', type: 'length', description: '日历日期格尺寸（DatePicker 面板）', defaultValue: '2rem', slider: { min: 1.5, max: 2.75, step: 0.125 } },
      { name: '--pactor-switch-track-w', type: 'length', description: 'Switch 轨道宽（拇指 = --pactor-control-box）', defaultValue: '2rem', slider: { min: 1.5, max: 2.75, step: 0.125 } },
      { name: '--pactor-switch-track-h', type: 'length', description: 'Switch 轨道高', defaultValue: '1.15rem', slider: { min: 0.875, max: 1.5, step: 0.0625 } },
      { name: '--pactor-slider-track-size', type: 'length', description: 'Slider 轨道厚度（拇指 = --pactor-control-box）', defaultValue: '0.375rem', slider: { min: 0.25, max: 0.625, step: 0.0625 } },
      { name: '--pactor-kbd-size', type: 'length', description: 'Kbd 高度 / 最小宽', defaultValue: '1.25rem', slider: { min: 1, max: 1.5, step: 0.0625 } },
      { name: '--pactor-panel-padding', type: 'length', description: '面板内边距（Dialog / AlertDialog / Empty / vendored Card）', defaultValue: '1.5rem', slider: { min: 1, max: 2, step: 0.125 } },
      { name: '--pactor-card-padding', type: 'length', description: '卡片级内边距（DSL Card、Alert 横向、Drawer/Sheet 头尾、Popover/HoverCard）', defaultValue: '1rem', slider: { min: 0.5, max: 1.5, step: 0.125 } },
      { name: '--pactor-alert-padding-y', type: 'length', description: 'Alert 纵向内边距', defaultValue: '0.75rem', slider: { min: 0.375, max: 1.25, step: 0.0625 } },
      { name: '--pactor-menu-nav-padding-y', type: 'length', description: 'DSL Menu 导航行纵向内边距（区别 dropdown 菜单项）', defaultValue: '0.5rem', slider: { min: 0.25, max: 0.875, step: 0.0625 } },
    ],
  },
  {
    key: 'style',
    title: '风格',
    tokens: [
      { name: '--font-sans', type: 'font', description: '全局字体族（body 及继承）', defaultValue: "ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif" },
      { name: '--background-image', type: 'image', description: '页面背景渐变或图片，与 --background 叠加', defaultValue: 'none' },
      { name: '--card-shadow', type: 'length', description: '卡片阴影', defaultValue: 'none' },
      { name: '--overlay-background', type: 'color', description: '模态遮罩（Dialog / Sheet / Drawer 幕布）', defaultValue: 'oklch(0 0 0 / 50%)' },
      { name: '--shadow-color', type: 'color', description: '弹层阴影颜色', defaultValue: 'oklch(0 0 0 / 10%)' },
      { name: '--login-panel-shadow', type: 'length', description: 'Login 浮层卡阴影（全库唯一默认开启的静止态阴影）', defaultValue: '0 20px 25px -5px var(--shadow-color), 0 8px 10px -6px var(--shadow-color)' },
    ],
  },
  {
    key: 'navigation',
    title: '导航',
    tokens: [
      { name: '--navigation-background', type: 'color', description: '导航表面背景（默认回退 --sidebar）', defaultValue: 'var(--sidebar)' },
      { name: '--navigation-foreground', type: 'color', description: '导航文字（默认回退 --sidebar-foreground）', defaultValue: 'var(--sidebar-foreground)' },
      { name: '--navigation-border', type: 'color', description: '导航容器边框（默认回退 --sidebar-border）', defaultValue: 'var(--sidebar-border)' },
      { name: '--navigation-item-hover-background', type: 'color', description: '导航项 hover 背景（默认回退 --menu-hover-background）', defaultValue: 'var(--menu-hover-background)' },
      { name: '--navigation-item-hover-foreground', type: 'color', description: '导航项 hover 文字', defaultValue: 'var(--menu-hover-foreground)' },
      { name: '--navigation-item-active-background', type: 'color', description: '导航项选中背景（默认回退 --menu-active-background）', defaultValue: 'var(--menu-active-background)' },
      { name: '--navigation-item-active-foreground', type: 'color', description: '导航项选中文字', defaultValue: 'var(--menu-active-foreground)' },
      { name: '--navigation-item-active-indicator', type: 'color', description: '导航项选中指示条（默认回退 --sidebar-primary）', defaultValue: 'var(--sidebar-primary)' },
      { name: '--navigation-item-active-indicator-foreground', type: 'color', description: 'solid 选中样式的前景（默认回退 --sidebar-primary-foreground）', defaultValue: 'var(--sidebar-primary-foreground)' },
      { name: '--navigation-group-title', type: 'color', description: '导航分组标题文字（默认回退 --muted-foreground）', defaultValue: 'var(--muted-foreground)' },
      { name: '--navigation-panel-background', type: 'color', description: '导航浮层表面（默认回退 --popover）', defaultValue: 'var(--popover)' },
      { name: '--navigation-panel-foreground', type: 'color', description: '导航浮层文字', defaultValue: 'var(--popover-foreground)' },
      { name: '--navigation-panel-border', type: 'color', description: '导航浮层边框（默认回退 --border）', defaultValue: 'var(--border)' },
      { name: '--navigation-panel-shadow', type: 'length', description: '导航浮层阴影（默认回退 --card-shadow）', defaultValue: 'var(--card-shadow)' },
      { name: '--navigation-width-sm', type: 'length', description: '导航面板宽度 small 档（规范 SM 216px）', defaultValue: '13.5rem', slider: { min: 10, max: 20, step: 0.5 } },
      { name: '--navigation-width-md', type: 'length', description: '导航面板宽度 middle 档（规范 MD 240px）', defaultValue: '15rem', slider: { min: 10, max: 20, step: 0.5 } },
      { name: '--navigation-width-lg', type: 'length', description: '导航面板宽度 large 档（规范 LG 272px）', defaultValue: '17rem', slider: { min: 14, max: 24, step: 0.5 } },
      { name: '--navigation-rail-width-sm', type: 'length', description: '导航 Rail 宽度 small 档（规范 SM 56px）', defaultValue: '3.5rem', slider: { min: 2, max: 6, step: 0.125 } },
      { name: '--navigation-rail-width-md', type: 'length', description: '导航 Rail 宽度 middle 档（规范 MD 64px）', defaultValue: '4rem', slider: { min: 2, max: 6, step: 0.125 } },
      { name: '--navigation-rail-width-lg', type: 'length', description: '导航 Rail 宽度 large 档（规范 LG 72px）', defaultValue: '4.5rem', slider: { min: 2.5, max: 7, step: 0.125 } },
      { name: '--navigation-rail-width-vertical-sm', type: 'length', description: '图文上下 Rail 宽度 small 档（规范 SM 72px）', defaultValue: '4.5rem', slider: { min: 3, max: 7, step: 0.125 } },
      { name: '--navigation-rail-width-vertical-md', type: 'length', description: '图文上下 Rail 宽度 middle 档（规范 MD 80px）', defaultValue: '5rem', slider: { min: 3, max: 8, step: 0.125 } },
      { name: '--navigation-rail-width-vertical-lg', type: 'length', description: '图文上下 Rail 宽度 large 档（规范 LG 88px）', defaultValue: '5.5rem', slider: { min: 3.5, max: 9, step: 0.125 } },
      { name: '--navigation-mobile-trigger-top', type: 'length', description: '移动端抽屉触发按钮距顶部（宿主自定义顶栏时覆盖）', defaultValue: '0.75rem', slider: { min: 0, max: 6, step: 0.25 } },
      { name: '--navigation-mobile-trigger-inline-start', type: 'length', description: '移动端抽屉触发按钮距起始边', defaultValue: '0.75rem', slider: { min: 0, max: 6, step: 0.25 } },
    ],
  },
];

/** 全部令牌名（扁平清单，与 styles.css :root 一一对应，供测试比对） */
export const TOKEN_NAMES: string[] = TOKEN_GROUPS.flatMap((group) =>
  group.tokens.map((token) => token.name),
);
