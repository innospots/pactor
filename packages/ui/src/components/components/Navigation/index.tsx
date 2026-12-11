import type { DslNode } from '@pactor-app/core';
import { useI18n, useRenderer } from '@pactor-app/runtime';
import type { CSSProperties, ReactNode } from 'react';

import {
  NavigationProvider,
  useNavigation,
} from '../../../ui/navigation/provider.js';
import { NavigationRoot } from '../../../ui/navigation/root.js';
import { NavigationShell } from '../../../ui/navigation/shell.js';
import type {
  NavigationAction,
  NavigationActionMenu,
  NavigationConfig,
  NavigationDisplayState,
  NavigationItem,
  NavigationLabels,
  NavigationProfile,
  NavigationSize,
} from '../../../ui/navigation/types.js';
import type { NavigationActionPayload } from '../../../ui/navigation/provider.js';
import type {
  GlobalSize,
  LanguageOption,
  LanguagePreference,
  SizeOption,
  ThemePreference,
  UserStatus,
} from '../../../ui/user-menu/index.js';
import type { ControlSize } from '../../control-size.js';
import { Icon } from '../Icon/index.js';
import {
  UserMenu,
  type UserMenuItemData,
  type UserMenuUserData,
} from '../UserMenu/index.js';

/**
 * 品牌区：标题 + 可选 logo（图片地址）。logo 仅作视觉标识，alt 为空；
 * 标题保留在可访问树中。收起态 / Rail 下标题视觉隐藏，无 logo 时显示首字
 * 标记；也可直接传 ReactNode 自定义。
 */
export interface NavigationBrand {
  title: string;
  logo?: string;
}

/**
 * 底栏账户菜单配置。
 *
 * 数据与偏好项语义同 `UserMenu` 组件（头像 / 姓名 / 在线状态 / 主题 /
 * 语言 / 界面密度 / 账户入口 / 退出）；回调统一由 NavigationProps 的
 * `onUserMenu*` 接收，配置对象只承载可序列化数据，DSL 可直接传入。
 * 展开态渲染为整行账户行，收起态与 Rail 自动收成头像圆钮。
 */
export interface NavigationUserMenuConfig {
  user: UserMenuUserData;
  /** 账户入口（建议 3–4 项） */
  items?: UserMenuItemData[];
  /** 受控在线状态；与 onUserMenuStatusChange 任一提供即显示状态点 */
  status?: UserStatus;
  defaultStatus?: UserStatus;
  /** 受控主题偏好 */
  theme?: ThemePreference;
  defaultTheme?: ThemePreference;
  /** 显示内联浅色 / 深色 / 跟随系统切换（缺省 true） */
  showTheme?: boolean;
  /** 受控语言偏好（BCP 47，如 zh-CN / en-US） */
  language?: LanguagePreference;
  defaultLanguage?: LanguagePreference;
  /** 显示“切换语言”子菜单（缺省 false） */
  showLanguage?: boolean;
  languages?: LanguageOption[];
  /** 640px 以上展示姓名与箭头（缺省 true，收起态自动隐藏） */
  showName?: boolean;
  /** 受控界面密度（UserMenu 的全局 density，不是导航宽度档位） */
  size?: GlobalSize;
  defaultSize?: GlobalSize;
  /** 显示「界面密度」内联切换（缺省 false） */
  showSize?: boolean;
  sizes?: SizeOption[];
  /** 退出项快捷键提示 */
  signOutKeys?: string[];
  /** 面板对齐（缺省 start） */
  align?: 'start' | 'center' | 'end';
  /**
   * 面板方向（缺省随布局）：展开态 `top`（贴底账户行向上展开）；
   * 收起态 / Rail 为 `right`（与导航并排，不遮挡图标条）。
   */
  side?: 'top' | 'right' | 'bottom' | 'left';
}

export interface NavigationProps {
  /** 品牌区（{ title, logo } 对象或任意 ReactNode） */
  brand?: NavigationBrand | ReactNode;
  /** 导航资源树（模块 / 分组 / 菜单项，可递归 children） */
  items?: NavigationItem[];
  /** 布局与交互配置；缺省按 Expanded / tree / middle 渲染 */
  navigation?: NavigationConfig;
  /** 当前路径：组件据此推导选中态，不订阅路由 */
  activePath?: string;
  /** 尺寸档位：ControlSize 三档（small→sm / middle→md / large→lg）或导航五级档位 xs–xl；默认 middle */
  size?: ControlSize | NavigationSize;
  /** Body 自定义内容槽（提供时优先于 items 菜单） */
  content?: DslNode;
  /** Footer 固定区内容槽 */
  footer?: DslNode;
  /**
   * 底栏账户菜单：提供时在 Footer 固定区渲染 UserMenu（位于 footer 槽之后，
   * 始终贴底）。展开态为整行账户行，收起态 / Rail 收成头像圆钮。
   */
  userMenu?: NavigationUserMenuConfig;
  /** 账户菜单入口选择（传出条目 value，缺省 label） */
  onUserMenuSelect?: (value: string) => void;
  /** 账户菜单退出登录 */
  onUserMenuSignOut?: () => void | Promise<unknown>;
  /** 账户菜单在线状态变化 */
  onUserMenuStatusChange?: (status: UserStatus) => void;
  /** 账户菜单主题变化（UserMenu 已同时应用到 documentElement） */
  onUserMenuThemeChange?: (theme: ThemePreference) => void;
  /** 账户菜单语言变化（UserMenu 非受控时已写入 localStorage） */
  onUserMenuLanguageChange?: (language: LanguagePreference) => void;
  /** 账户菜单界面密度变化（UserMenu 已同时应用到 documentElement） */
  onUserMenuSizeChange?: (size: GlobalSize) => void;
  /** 菜单项导航回调：提供时阻止原生跳转并回传 { item, route } */
  onNavigate?: (payload: { item: NavigationItem; route: string }) => void;
  /** 固定功能动作资源（navigation.regions 的 ref 按 id 引用） */
  actions?: Record<string, NavigationAction>;
  /** 固定功能菜单资源（动作 menuRef 引用，支持分组 / 子菜单 / 危险确认） */
  actionMenus?: Record<string, NavigationActionMenu>;
  /** 个人信息（profile 动作的头像 / 姓名 / 第二行信息） */
  profile?: NavigationProfile;
  /** 固定功能动作触发回调（DSL 事件，payload.id 为动作 id 或菜单项 action 标识） */
  onAction?: (payload: NavigationActionPayload) => void;
  /** 已授予的权限标识集合：提供时按 items 的 permission 过滤未授权项（前端兜底，可绑 ${state.x}） */
  permissions?: readonly string[];
  /**
   * 受控布局状态：`expanded` / `collapsed` / `hidden`。提供时内部折叠控制
   * 不再自行改写状态，而是通过 `onDisplayStateChange` 回传请求。
   */
  displayState?: NavigationDisplayState;
  /** 非受控初始布局状态（缺省 expanded，允许配置持久化值优先） */
  defaultState?: NavigationDisplayState;
  /** 布局状态变化回调（受控与非受控均会触发） */
  onDisplayStateChange?: (state: NavigationDisplayState) => void;
  /** 通用：根节点 class（完整布局为外层容器，仅导航时为导航表面） */
  className?: string;
  /** 通用：根节点内联样式（同 className 挂载规则） */
  style?: CSSProperties;
  /** 可选主内容区（DSL 子树由 Renderer 渲染后传入）：提供时渲染「导航 + 主内容」完整布局 */
  children?: ReactNode;
}

/** 图标渲染（UI 层不依赖 Icon，由 DSL 层注入） */
function renderNavigationIcon(name: string): ReactNode {
  return <Icon name={name} size="sm" />;
}

/** ControlSize（全局密度三档）→ 导航五级尺寸档位的回退档 */
const CONTROL_SIZE_TO_NAV_SIZE = {
  small: 'sm',
  middle: 'md',
  large: 'lg',
} as const;

const NAV_SIZES = ['xs', 'sm', 'md', 'lg', 'xl'] as const;

/** size 入参兼容 ControlSize 三档与导航五级档位 */
function resolveNavigationSize(size: ControlSize | NavigationSize): NavigationSize {
  if (size in CONTROL_SIZE_TO_NAV_SIZE) {
    return CONTROL_SIZE_TO_NAV_SIZE[size as ControlSize];
  }
  return (NAV_SIZES as readonly string[]).includes(size) ? (size as NavigationSize) : 'md';
}

function isBrandObject(
  brand: NavigationProps['brand'],
): brand is NavigationBrand {
  return (
    typeof brand === 'object' &&
    brand !== null &&
    !('$$typeof' in brand) &&
    'title' in brand
  );
}

function BrandNode({ brand }: { brand: NavigationProps['brand'] }) {
  if (brand === undefined || brand === null) {
    return null;
  }
  if (isBrandObject(brand)) {
    const monogram = Array.from(brand.title.trim())[0] ?? '?';
    return (
      <div
        data-slot="navigation-brand"
        className="flex min-w-0 items-center gap-2 px-1"
      >
        {brand.logo ? (
          <img
            data-slot="navigation-brand-logo"
            src={brand.logo}
            alt=""
            className="size-6 shrink-0"
          />
        ) : null}
        <span
          data-slot="navigation-brand-title"
          className="truncate text-sm font-semibold"
        >
          {brand.title}
        </span>
        {brand.logo ? null : (
          <span
            data-slot="navigation-brand-monogram"
            aria-hidden="true"
            className="size-6 shrink-0 items-center justify-center rounded-md bg-(--navigation-item-active-background) text-xs font-semibold text-(--navigation-item-active-foreground)"
          >
            {monogram}
          </span>
        )}
      </div>
    );
  }
  return <>{brand}</>;
}

type Translate = (key: string, params?: Record<string, unknown>) => string;

/** labelKey / shortLabelKey 解析：未命中时回退静态文案 */
function translateText(
  t: Translate,
  key: string | undefined,
  fallback: string | undefined,
): string | undefined {
  if (key === undefined) {
    return fallback;
  }
  const value = t(key);
  return value === key ? fallback : value;
}

/** 递归解析 items 的 labelKey / shortLabelKey（children 同步处理） */
function localizeItems(
  items: readonly NavigationItem[],
  t: Translate,
): NavigationItem[] {
  return items.map((item) => {
    const next: NavigationItem = {
      ...item,
      label: translateText(t, item.labelKey, item.label),
      shortLabel: translateText(t, item.shortLabelKey, item.shortLabel),
      badgeLabel: translateText(t, item.badgeLabelKey, item.badgeLabel),
    };
    if (item.children !== undefined) {
      next.children = localizeItems(item.children, t);
    }
    return next;
  });
}

/** 解析动作资源的 labelKey */
function localizeActions(
  actions: Record<string, NavigationAction> | undefined,
  t: Translate,
): Record<string, NavigationAction> | undefined {
  if (actions === undefined) {
    return undefined;
  }
  return Object.fromEntries(
    Object.entries(actions).map(([id, action]) => [
      id,
      { ...action, label: translateText(t, action.labelKey, action.label) },
    ]),
  );
}

/** 解析功能菜单资源的 titleKey / labelKey / descriptionKey */
function localizeActionMenus(
  menus: Record<string, NavigationActionMenu> | undefined,
  t: Translate,
): Record<string, NavigationActionMenu> | undefined {
  if (menus === undefined) {
    return undefined;
  }
  return Object.fromEntries(
    Object.entries(menus).map(([id, menu]) => [
      id,
      {
        ...menu,
        title: translateText(t, menu.titleKey, menu.title),
        groups: menu.groups.map((group) => ({
          ...group,
          label: translateText(t, group.labelKey, group.label),
          items: group.items.map((item) => ({
            ...item,
            label: translateText(t, item.labelKey, item.label),
            description: translateText(t, item.descriptionKey, item.description),
          })),
        })),
      },
    ]),
  );
}

/**
 * 底栏账户菜单：面板方向随导航布局自适应（设计稿 `fullState() ? 'top' : 'right'`）——
 * 展开态为整行账户行，向上展开；收起态 / Rail 为头像圆钮，向右与导航并排展开。
 * 显式传入 `side` 时以配置为准。
 */
function NavigationFooterUserMenu({
  config,
  onSelect,
  onSignOut,
  onStatusChange,
  onThemeChange,
  onLanguageChange,
  onSizeChange,
}: {
  config: NavigationUserMenuConfig;
  onSelect?: (value: string) => void;
  onSignOut?: () => void | Promise<unknown>;
  onStatusChange?: (status: UserStatus) => void;
  onThemeChange?: (theme: ThemePreference) => void;
  onLanguageChange?: (language: LanguagePreference) => void;
  onSizeChange?: (size: GlobalSize) => void;
}) {
  const { config: navigationConfig, displayState } = useNavigation();
  const fullyExpanded =
    navigationConfig.layout === 'expanded' && displayState === 'expanded';
  return (
    <UserMenu
      {...config}
      variant="sidebar"
      align={config.align ?? 'start'}
      side={config.side ?? (fullyExpanded ? 'top' : 'right')}
      onSelect={onSelect}
      onSignOut={onSignOut}
      onStatusChange={onStatusChange}
      onThemeChange={onThemeChange}
      onLanguageChange={onLanguageChange}
      onSizeChange={onSizeChange}
    />
  );
}

/**
 * Navigation DSL 组件：页面级导航组合。
 *
 * - 原生接入 Pactor 体系：`size` 复用 `ControlSize`，颜色/结构走
 *   `--navigation-*` 令牌，内置文案经 `useI18n()` 解析；
 * - `children` 提供时渲染「导航 + 主内容」完整响应式布局（Shell），
 *   省略时只渲染导航表面（供 Layout/Sider 等容器嵌入）；
 * - `content` 槽优先于 `items` 渲染 Body；两者都缺省时 Body 为空且不报错；
 * - `displayState` 受控三态可直接由 DSL state 驱动，内部折叠控制通过
 *   `onDisplayStateChange` 事件回传请求（配合 `setState` 写回即可）；
 * - `userMenu` 在 Footer 固定区贴底渲染账户菜单（展开为整行，收起 / Rail
 *   为头像圆钮）；账户入口与退出经 `onUserMenuSelect` / `onUserMenuSignOut`
 *   回传，主题 / 语言 / 密度默认由 UserMenu 自行应用与持久化。
 */
export function Navigation({
  brand,
  items = [],
  navigation,
  activePath,
  size = 'middle',
  content,
  footer,
  userMenu,
  onUserMenuSelect,
  onUserMenuSignOut,
  onUserMenuStatusChange,
  onUserMenuThemeChange,
  onUserMenuLanguageChange,
  onUserMenuSizeChange,
  onNavigate,
  actions,
  actionMenus,
  profile,
  onAction,
  permissions,
  displayState,
  defaultState,
  onDisplayStateChange,
  className,
  style,
  children,
}: NavigationProps) {
  const { t } = useI18n();
  const { renderChildren } = useRenderer();

  const labels: NavigationLabels = {
    label: t('pactor.navigation.label'),
    expand: t('pactor.navigation.expand'),
    collapse: t('pactor.navigation.collapse'),
    openMenu: t('pactor.navigation.openMenu', {
      label: t('pactor.navigation.label'),
    }),
    closeMenu: t('pactor.navigation.closeMenu', {
      label: t('pactor.navigation.label'),
    }),
    closeOverlay: t('pactor.navigation.closeOverlay'),
    toggle: t('pactor.navigation.toggle'),
    badgeCount: t('pactor.navigation.badgeCount'),
    back: t('pactor.navigation.back'),
    confirmAction: t('pactor.navigation.confirmAction'),
  };

  const localizedItems = localizeItems(items, t);
  const localizedActions = localizeActions(actions, t);
  const localizedActionMenus = localizeActionMenus(actionMenus, t);
  const header =
    brand === undefined || brand === null ? undefined : <BrandNode brand={brand} />;
  const contentNode = content === undefined ? undefined : renderChildren([content]);

  // 账户菜单固定在 Footer 固定区，排在 footer 槽之后（头像贴底）；
  // 展开态为整行账户行，收起态 / Rail 由布局的 data-collapsible="icon" 收成头像圆钮
  const userMenuNode =
    userMenu === undefined ? undefined : (
      <NavigationFooterUserMenu
        config={userMenu}
        onSelect={onUserMenuSelect}
        onSignOut={onUserMenuSignOut}
        onStatusChange={onUserMenuStatusChange}
        onThemeChange={onUserMenuThemeChange}
        onLanguageChange={onUserMenuLanguageChange}
        onSizeChange={onUserMenuSizeChange}
      />
    );
  const footerNode =
    footer === undefined && userMenuNode === undefined ? undefined : (
      <>
        {footer === undefined ? null : renderChildren([footer])}
        {userMenuNode}
      </>
    );

  const provider = (
    <NavigationProvider
      items={localizedItems}
      navigation={navigation}
      activePath={activePath}
      size={resolveNavigationSize(size)}
      labels={labels}
      displayState={displayState}
      defaultState={defaultState}
      onDisplayStateChange={onDisplayStateChange}
      onNavigate={onNavigate}
      actions={localizedActions}
      actionMenus={localizedActionMenus}
      profile={profile}
      onAction={onAction}
      permissions={permissions}
      renderIcon={renderNavigationIcon}
    >
      {children !== undefined && children !== null ? (
        <NavigationShell
          className={className}
          style={style}
          header={header}
          footer={footerNode}
          navigationContent={contentNode}
        >
          {children}
        </NavigationShell>
      ) : (
        <NavigationRoot
          className={className}
          style={style}
          header={header}
          footer={footerNode}
        >
          {contentNode}
        </NavigationRoot>
      )}
    </NavigationProvider>
  );

  return provider;
}
