/**
 * 统一菜单项：三种结构（tree / accordion / group）、Rail 与浮层共用。
 *
 * 语义：
 * - 叶子有 route → `<a href>`；父节点按 parentAction 渲染为展开按钮 /
 *   导航链接 / split（文字导航 + 独立箭头按钮）。
 * - 仅图标展示 → `aria-label` + Tooltip；禁用项 `aria-disabled` 且不触发。
 * - 展开箭头三形态；active 由 Provider 统一推导，本组件不写 active。
 */
import {
  ChevronRightIcon,
  MinusIcon,
  PlusIcon,
} from 'lucide-react';
import type { MouseEvent, ReactElement, ReactNode } from 'react';
import { useLayoutEffect, useRef, useState } from 'react';

import { cn } from '../../../lib/utils.js';
import { Tooltip, TooltipContent, TooltipTrigger } from '../../tooltip.js';
import { useNavigation } from '../provider.js';
import { findFirstLeafRoute } from '../resolve.js';
import type {
  NavigationExpandIcon,
  NavigationItem,
  NavigationItemDisplay,
  NavigationItemDisplayDirection,
  NavigationOverlayState,
  NavigationParentAction,
  NavigationTooltipMode,
} from '../types.js';

/** 展开指示形态：chevron 旋转 / triangle 旋转 / plus-minus 切换 */
export function NavigationExpandIndicator({
  icon = 'chevron',
  expanded,
  className,
}: {
  icon?: NavigationExpandIcon;
  expanded: boolean;
  className?: string;
}) {
  const base = cn(
    'size-4 shrink-0 text-muted-foreground transition-transform duration-150',
    className,
  );
  if (icon === 'plus-minus') {
    return expanded ? (
      <MinusIcon aria-hidden className={base} data-expand-icon="plus-minus" />
    ) : (
      <PlusIcon aria-hidden className={base} data-expand-icon="plus-minus" />
    );
  }
  if (icon === 'triangle') {
    // 实心圆角三角（lucide 的描边空心三角在 16px 下观感过重）；展开时旋转指下
    return (
      <svg
        viewBox="0 0 24 24"
        fill="currentColor"
        aria-hidden="true"
        data-expand-icon="triangle"
        className={cn(base, expanded && 'rotate-90')}
      >
        <path d="M8 5.1v13.8c0 .8.9 1.3 1.6.9l10.4-6.9c.6-.4.6-1.4 0-1.8L9.6 4.2c-.7-.4-1.6.1-1.6.9Z" />
      </svg>
    );
  }
  return (
    <ChevronRightIcon
      aria-hidden
      data-expand-icon="chevron"
      className={cn(base, expanded && 'rotate-90')}
    />
  );
}

export interface NavigationMenuItemProps {
  item: NavigationItem;
  /** 层级（树 / 手风琴），同时决定缩进 */
  depth?: number;
  /** 每级缩进 px（仅 tree 结构传入） */
  indent?: number;
  /** 覆盖全局 display（Rail 强制 icon，浮层可覆盖） */
  display?: NavigationItemDisplay;
  /** 覆盖全局方向 */
  direction?: NavigationItemDisplayDirection;
  /** 使用 shortLabel（收起态） */
  compactLabel?: boolean;
  /** Tooltip 模式（缺省 auto：仅图标时显示；never 仅保留 aria-label） */
  tooltipMode?: NavigationTooltipMode;
  /** 覆盖父节点行为（缺省取 tree.parentAction） */
  parentAction?: NavigationParentAction;
  /** 覆盖展开指示形态 */
  expandIcon?: NavigationExpandIcon;
  /** Rail 模式：父节点点击打开浮层 / 跳转 defaultRoute */
  variant?: 'tree' | 'rail';
  /** Rail 模式下父节点点击打开的浮层；null 表示不展开（缺省取 interaction.behavior） */
  overlayOnActivate?: Exclude<NavigationOverlayState, 'closed'> | null;
  /** 是否渲染展开指示（默认父节点渲染） */
  showExpandIndicator?: boolean;
  className?: string;
}

/** 一级模块下数字角标合计（Rail 收起态用圆点提示后代待处理数量） */
function sumNumericBadges(item: NavigationItem): number {
  let total = 0;
  for (const child of item.children ?? []) {
    if (typeof child.badge === 'number' && Number.isFinite(child.badge)) {
      total += child.badge;
    }
    total += sumNumericBadges(child);
  }
  return total;
}

/**
 * 竖排（图文上下）标签：不截断，按容器可用宽度对文字做 transform: scale
 * 等比缩小（收起 / Rail 窄宽度下长文案保持完整可见）。外层限宽裁切，内层
 * 单行量取自然宽度；宽度 / 文案 / 密度变化时经 ResizeObserver 重算。
 */
function ShrinkLabel({ text }: { text: string }) {
  const outerRef = useRef<HTMLSpanElement | null>(null);
  const innerRef = useRef<HTMLSpanElement | null>(null);
  const [scale, setScale] = useState(1);

  useLayoutEffect(() => {
    const outer = outerRef.current;
    const inner = innerRef.current;
    if (!outer || !inner) {
      return;
    }
    const update = () => {
      const available = outer.clientWidth;
      const natural = inner.offsetWidth;
      // 超出才缩放；可用宽度减 1px 消除取整带来的边缘裁切
      const next =
        available > 0 && natural > available ? (available - 1) / natural : 1;
      setScale((prev) => (Math.abs(prev - next) > 0.01 ? next : prev));
    };
    update();
    if (typeof ResizeObserver === 'undefined') {
      return;
    }
    const observer = new ResizeObserver(update);
    observer.observe(outer);
    observer.observe(inner);
    return () => observer.disconnect();
  }, [text]);

  // 外层用 flex 居中：超宽内层向两侧对称溢出（text-align 对超宽内容会退化为
  // 起始对齐），配合内层中心缩放后视觉宽度恰好落在可用宽度内
  return (
    <span
      ref={outerRef}
      data-slot="navigation-item-label"
      className="flex w-full min-w-0 justify-center overflow-hidden"
    >
      <span
        ref={innerRef}
        data-slot="navigation-item-label-text"
        className="inline-block whitespace-nowrap"
        style={{
          transform: scale === 1 ? undefined : `scale(${scale})`,
          transformOrigin: 'center',
        }}
      >
        {text}
      </span>
    </span>
  );
}

export function NavigationMenuItem({
  item,
  depth = 0,
  indent,
  display,
  direction,
  compactLabel = false,
  tooltipMode,
  parentAction,
  expandIcon,
  variant = 'tree',
  overlayOnActivate,
  showExpandIndicator = true,
  className,
}: NavigationMenuItemProps) {
  const {
    activeMenuId,
    actions,
    config,
    domIdPrefix,
    isActive,
    isExpanded,
    labels,
    overlayModuleId,
    overlayState,
    renderIcon,
  } = useNavigation();

  const children = item.children ?? [];
  const isParent = children.length > 0;
  const expanded = isParent && isExpanded(item.id);
  const active = isActive(item.id);
  const current = activeMenuId === item.id;
  const disabled = item.disabled === true;

  const resolvedParentAction =
    parentAction ?? config.expanded.presentation.tree.parentAction;
  const resolvedExpandIcon =
    expandIcon ?? config.expanded.presentation.tree.expandIcon;
  const resolvedDisplay = display ?? item.display ?? config.appearance.display;
  const resolvedDirection =
    direction ?? item.direction ?? config.appearance.direction;
  const iconScope = config.appearance.iconScope;
  const iconAllowed =
    iconScope === 'all' ||
    (iconScope === 'parent' && isParent) ||
    (iconScope === 'root' && depth === 0);
  const hasIcon =
    iconAllowed && item.icon !== undefined && renderIcon !== undefined;

  const fullLabel = item.label ?? item.shortLabel ?? item.id;
  const labelText = compactLabel
    ? (item.shortLabel ?? item.label ?? item.id)
    : fullLabel;

  // 缺图标 / 缺文案时降级，避免渲染空行
  let mode = resolvedDisplay;
  if ((mode === 'icon' || mode === 'icon-label') && !hasIcon) {
    mode = 'label';
  }
  if (mode === 'label' && labelText === '' && hasIcon) {
    mode = 'icon';
  }
  const showIcon = mode !== 'label' && hasIcon;
  const showLabel = mode !== 'icon';

  const parentRoute =
    item.defaultRoute ?? item.route ?? findFirstLeafRoute(item);
  const leafRoute = item.route;
  const href = isParent
    ? resolvedParentAction === 'expand'
      ? undefined
      : parentRoute
    : leafRoute;

  // Rail：有路由的父节点直接跳转，否则点击展开浮层；再次点击同一项关闭。
  const railRoute = variant === 'rail' ? (item.defaultRoute ?? item.route) : undefined;
  const overlayTarget =
    variant === 'rail' && isParent && railRoute === undefined
      ? overlayOnActivate === null
        ? null
        : (overlayOnActivate ??
          (config.interaction.behavior === 'expand-primary'
            ? 'primary'
            : 'secondary'))
      : null;
  const overlayOpen =
    overlayTarget !== null &&
    overlayState === overlayTarget &&
    overlayModuleId === item.id;
  // Rail 的 expand-primary 由导航条自身撑开（layouts/rail.tsx），不存在独立
  // 面板：不报 aria-haspopup，aria-controls 指向 surface 容器
  const railSelfExpand =
    variant === 'rail' && overlayTarget === 'primary' && config.layout === 'rail';
  const overlayPanelId = railSelfExpand
    ? `${domIdPrefix}-rail-surface`
    : overlayTarget === 'navigation'
      ? `${domIdPrefix}-navigation-panel`
      : overlayTarget === 'secondary'
        ? `${domIdPrefix}-secondary-panel`
        : overlayTarget === 'primary'
          ? `${domIdPrefix}-primary-panel`
          : undefined;
  const ariaExpanded = isParent
    ? overlayTarget !== null
      ? overlayOpen
      : variant === 'rail'
        ? undefined
        : expanded
    : undefined;

  const iconNode: ReactNode = showIcon ? (
    <span
      data-slot="navigation-icon"
      className="flex shrink-0 items-center justify-center [&_svg]:size-(--navigation-icon-size)"
    >
      {renderIcon?.(item.icon!)}
    </span>
  ) : null;

  const descendantBadgeCount =
    variant === 'rail' && isParent && item.badge === undefined
      ? sumNumericBadges(item)
      : 0;
  const badgeValue =
    item.badge ?? (descendantBadgeCount > 0 ? descendantBadgeCount : undefined);
  // 视觉角标保持精简，语义数量交给可访问名称（数字缺省走 labels.badgeCount）
  const badgeDescription =
    badgeValue === undefined
      ? undefined
      : (item.badgeLabel ??
        (typeof badgeValue === 'number'
          ? labels.badgeCount.replace('{{count}}', String(badgeValue))
          : undefined));

  // 角标三态：仅图标 → 右上角状态点；图文上下（收起 / Rail 竖排）→ 数字
  // 角标吸附到菜单项右上角；其余 → 行尾内联数字角标
  const cornerBadge = showLabel && resolvedDirection === 'vertical';
  const badgeNode: ReactNode =
    badgeValue === undefined ? null : !showLabel ? (
      <span
        data-slot="navigation-badge-dot"
        aria-hidden="true"
        className="absolute end-1 top-1 size-1.5 rounded-full bg-(--navigation-item-active-indicator)"
      />
    ) : cornerBadge ? (
      <span
        data-slot="navigation-badge"
        aria-hidden="true"
        className="absolute end-1 top-1 inline-flex h-4 min-w-4 shrink-0 items-center justify-center rounded-full bg-(--navigation-item-active-background) px-1 text-[10px] leading-none font-medium text-(--navigation-item-active-foreground)"
      >
        {badgeValue}
      </span>
    ) : (
      <span
        data-slot="navigation-badge"
        aria-hidden="true"
        className="ms-auto inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-(--navigation-item-active-background) px-1.5 text-xs leading-none font-medium text-(--navigation-item-active-foreground)"
      >
        {badgeValue}
      </span>
    );

  const badgeDescriptionNode =
    showLabel && badgeDescription !== undefined ? (
      <span data-slot="navigation-badge-description" className="sr-only">
        {badgeDescription}
      </span>
    ) : null;

  const accessibleLabel = showLabel
    ? undefined
    : [fullLabel, badgeDescription]
        .filter((part): part is string => part !== undefined && part !== '')
        .join(', ');

  const expandIconSide = config.expanded.presentation.tree.expandIconSide;
  const indicatorNode: ReactNode =
    isParent && showExpandIndicator && showLabel ? (
      <NavigationExpandIndicator
        icon={resolvedExpandIcon}
        expanded={expanded}
        className={cn(
          expandIconSide === 'right' && 'ms-auto',
          active && 'text-current',
        )}
      />
    ) : null;

  const activeStyle =
    config.appearance.activeStyle === 'fill'
      ? 'soft'
      : config.appearance.activeStyle;
  const indicatorClass =
    config.appearance.indicatorSide === 'right'
      ? 'before:absolute before:inset-y-1.5 before:end-0 before:w-0.5 before:rounded-full before:bg-(--navigation-item-active-indicator)'
      : 'before:absolute before:inset-y-1.5 before:start-0 before:w-0.5 before:rounded-full before:bg-(--navigation-item-active-indicator)';
  const activeClass =
    activeStyle === 'soft'
      ? 'bg-(--navigation-item-active-background) font-medium text-(--navigation-item-active-foreground)'
      : activeStyle === 'solid'
        ? 'bg-(--navigation-item-active-indicator) font-medium text-(--navigation-item-active-indicator-foreground)'
        : activeStyle === 'outline'
          ? 'border-(--navigation-item-active-indicator) font-medium text-(--navigation-item-active-foreground)'
          : activeStyle === 'plain'
            ? 'font-medium text-(--navigation-item-active-foreground)'
            : activeStyle === 'pill'
              ? 'rounded-full bg-(--navigation-item-active-background) font-medium text-(--navigation-item-active-foreground)'
              : cn(
                  'font-medium text-(--navigation-item-active-foreground)',
                  indicatorClass,
                );

  const rowBase = cn(
    'group/nav-item relative flex w-full min-w-0 cursor-pointer items-center gap-(--navigation-item-gap) rounded-(--navigation-item-radius) border border-transparent px-(--navigation-item-padding-x) text-start text-[length:var(--navigation-font-size)] leading-5 outline-none transition-colors select-none',
    'h-(--navigation-row-height)',
    'focus-visible:ring-[3px] focus-visible:ring-ring',
    resolvedDirection === 'vertical' && showLabel
      ? 'h-auto min-h-(--navigation-vertical-min-height) flex-col justify-center gap-0.5 py-1'
      : config.appearance.labelLines === 2 && showLabel
        ? 'h-auto min-h-(--navigation-row-height) py-1'
        : null,
    showLabel ? null : 'justify-center px-0',
    active
      ? activeClass
      : 'text-(--navigation-foreground) hover:bg-(--navigation-item-hover-background) hover:text-(--navigation-item-hover-foreground)',
    disabled ? 'pointer-events-none opacity-50' : null,
    className,
  );

  const dataProps = {
    'data-slot': 'navigation-item',
    'data-depth': depth,
    'data-display': mode,
    'data-active': active ? '' : undefined,
    'data-expanded': isParent ? String(expanded) : undefined,
    'data-disabled': disabled ? 'true' : undefined,
    'data-module-id': depth === 0 && item.type !== 'group' ? item.id : undefined,
    'aria-disabled': disabled ? 'true' : undefined,
    'aria-label': accessibleLabel,
    'aria-expanded': ariaExpanded,
    'aria-haspopup':
      overlayTarget === null || railSelfExpand ? undefined : ('dialog' as const),
    'aria-controls':
      overlayOpen && overlayPanelId !== undefined ? overlayPanelId : undefined,
  } as const;

  const style =
    indent === undefined
      ? undefined
      : {
          paddingInlineStart: `calc(${indent * depth}px + var(--navigation-item-padding-x))`,
        };

  // 悬停触发（interaction.trigger='hover'）：进入一级项调度浮层开合；
  // 悬停无浮层目标的项时，已打开的二级浮层调度关闭（与原型行为一致）
  const handlePointerEnter =
    variant === 'rail'
      ? () => {
          if (disabled) {
            return;
          }
          if (overlayTarget !== null) {
            actions.scheduleOverlayOpen(overlayTarget, item.id);
          } else if (overlayState === 'secondary') {
            actions.scheduleOverlayClose();
          }
        }
      : undefined;

  const handleActivate = (event: MouseEvent<HTMLElement>) => {    if (disabled) {
      event.preventDefault();
      return;
    }
    if (!isParent) {
      if (leafRoute !== undefined) {
        actions.navigate(event, item, leafRoute);
      }
      return;
    }

    if (variant === 'rail') {
      event.preventDefault();
      if (railRoute !== undefined) {
        actions.navigate(event, item, railRoute);
        return;
      }
      if (overlayTarget === null) {
        return;
      }
      if (overlayOpen) {
        actions.closeOverlay({ restoreFocus: true });
        return;
      }
      actions.openOverlay(overlayTarget, item.id);
      return;
    }

    if (resolvedParentAction === 'expand') {
      event.preventDefault();
      actions.toggleNode(item.id);
      return;
    }
    if (resolvedParentAction === 'navigate') {
      if (parentRoute !== undefined) {
        actions.navigate(event, item, parentRoute);
      } else {
        event.preventDefault();
      }
      if (!expanded) {
        actions.expandNode(item.id);
      }
    }
  };

  const labelLines = config.appearance.labelLines;
  // 竖排标签走缩放适配（ShrinkLabel），横排保持截断 / 双行折行
  const labelNode = !showLabel ? null : resolvedDirection === 'vertical' ? (
    <ShrinkLabel text={labelText} />
  ) : (
    <span
      data-slot="navigation-item-label"
      className={cn('min-w-0 flex-1', labelLines === 2 ? 'line-clamp-2' : 'truncate')}
    >
      {labelText}
    </span>
  );

  const content =
    expandIconSide === 'left' ? (
      <>
        {indicatorNode}
        {iconNode}
        {labelNode}
        {badgeNode}
        {badgeDescriptionNode}
      </>
    ) : (
      <>
        {iconNode}
        {labelNode}
        {badgeNode}
        {badgeDescriptionNode}
        {indicatorNode}
      </>
    );

  const commonProps = {
    ...dataProps,
    'aria-current': current ? ('page' as const) : undefined,
    onPointerEnter: handlePointerEnter,
  };

  // split：文字区域与展开箭头是两个独立焦点目标，箭头不触发导航
  if (isParent && resolvedParentAction === 'split') {
    const labelArea =
      parentRoute !== undefined ? (
        <a
          href={parentRoute}
          onClick={(event) => actions.navigate(event, item, parentRoute)}
          className="flex min-w-0 flex-1 items-center gap-2"
          aria-current={current ? 'page' : undefined}
        >
          {iconNode}
          {labelNode}
          {badgeNode}
        </a>
      ) : (
        <button
          type="button"
          onClick={(event) => {
            event.preventDefault();
            actions.toggleNode(item.id);
          }}
          className="flex min-w-0 flex-1 items-center gap-2 text-start"
        >
          {iconNode}
          {labelNode}
          {badgeNode}
        </button>
      );
    const element = (
      <div
        {...commonProps}
        aria-expanded={undefined}
        className={rowBase}
        style={style}
      >
        {labelArea}
        <button
          type="button"
          aria-expanded={expanded}
          aria-label={expanded ? labels.collapse : labels.expand}
          className="flex size-5 shrink-0 items-center justify-center rounded-sm outline-none focus-visible:ring-[3px] focus-visible:ring-ring hover:bg-(--navigation-item-hover-background)"
          onClick={(event) => {
            event.preventDefault();
            event.stopPropagation();
            actions.toggleNode(item.id);
          }}
        >
          <NavigationExpandIndicator
            icon={resolvedExpandIcon}
            expanded={expanded}
          />
        </button>
      </div>
    );
    return maybeTooltip(
      element,
      showLabel,
      fullLabel,
      overlayOpen,
      tooltipMode,
      variant === 'rail',
    );
  }

  const element =
    href !== undefined ? (
      <a
        {...commonProps}
        href={href}
        className={rowBase}
        style={style}
        onClick={handleActivate}
      >
        {content}
      </a>
    ) : isParent || disabled ? (
      <button
        {...commonProps}
        type="button"
        className={rowBase}
        style={style}
        onClick={handleActivate}
      >
        {content}
      </button>
    ) : (
      <div {...commonProps} className={rowBase} style={style}>
        {content}
      </div>
    );

  return maybeTooltip(
    element,
    showLabel,
    fullLabel,
    overlayOpen,
    tooltipMode,
    variant === 'rail',
  );
}

/** 仅图标项：Tooltip（含完整 label）+ aria-label；浮层打开时抑制气泡；never 仅保留 aria-label。
 *  force（Rail 专用）：一级撑开会切换 display（图标 ⇄ 图文），强制保持
 *  Tooltip 树结构不变、仅禁用气泡，避免重挂载触发按钮导致焦点丢失。 */
function maybeTooltip(
  element: ReactElement,
  showLabel: boolean,
  fullLabel: string,
  suppressed = false,
  mode: NavigationTooltipMode = 'auto',
  force = false,
): ReactNode {
  if (mode === 'never') {
    return element;
  }
  if (showLabel && !force) {
    return element;
  }
  return (
    <Tooltip disabled={suppressed || showLabel}>
      <TooltipTrigger render={element} delay={0} />
      <TooltipContent side="right" sideOffset={8}>
        {fullLabel}
      </TooltipContent>
    </Tooltip>
  );
}
