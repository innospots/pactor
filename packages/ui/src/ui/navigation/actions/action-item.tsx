/**
 * 区域动作项：把 regions 的 ref 解析为具体控件。
 *
 * - 保留 ref：`brand` / `content` 渲染宿主传入的 Header / Footer 内容，
 *   `collapse` 渲染内置折叠控制；
 * - `menu` / `profile`：点击打开 menuRef 引用的功能菜单浮层（再次点击关闭）；
 * - `route`：导航链接（走统一 navigate，不改变 active 推导）；
 * - `action`：经 `triggerAction` 回传宿主，组件不内置业务行为；
 * - `divider`：分隔线。
 */
import { useState, type MouseEvent, type ReactNode } from 'react';

import { cn } from '../../../lib/utils.js';
import { Avatar, AvatarFallback, AvatarImage } from '../../avatar.js';
import { Tooltip, TooltipContent, TooltipTrigger } from '../../tooltip.js';
import { useNavigation } from '../provider.js';
import { NavigationCollapseControl } from '../regions/collapse-control.js';
import type {
  NavigationAction,
  NavigationRegionItemDisplay,
} from '../types.js';
import { NavigationActionMenuPopover } from './action-menu.js';

export interface NavigationActionItemProps {
  /** regions 节点引用的动作 id（或保留 ref：brand / content / collapse） */
  id: string;
  /** 展示形态覆盖（缺省 icon-label；profile 缺省 full） */
  display?: NavigationRegionItemDisplay;
  /** 触发点所在区域（功能菜单缺省弹出位置推导用） */
  area: 'header' | 'footer';
  /** 保留 ref 内容：brand → Header 内容；content → Footer 内容 */
  reserved?: { brand?: ReactNode; content?: ReactNode };
  className?: string;
}

export function NavigationActionItem({
  id,
  display,
  area,
  reserved,
  className,
}: NavigationActionItemProps) {
  const { actionResources } = useNavigation();

  if (id === 'brand') {
    return <>{reserved?.brand ?? null}</>;
  }
  if (id === 'content') {
    return <>{reserved?.content ?? null}</>;
  }
  if (id === 'collapse') {
    return (
      <NavigationCollapseControl
        position="footer"
        compact={display !== 'icon-label' && display !== 'label'}
        className={className}
      />
    );
  }

  const action = actionResources[id];
  if (action === undefined) {
    console.warn(`[Navigation] regions 引用了未注册的动作（${id}），已忽略`);
    return null;
  }
  if (action.type === 'divider') {
    return (
      <div
        role="separator"
        className={cn('mx-1 my-1 h-px bg-(--navigation-border)', className)}
      />
    );
  }

  return (
    <NavigationActionButton
      id={id}
      action={action}
      display={display}
      area={area}
      className={className}
    />
  );
}

function NavigationActionButton({
  id,
  action,
  display,
  area,
  className,
}: {
  id: string;
  action: NavigationAction;
  display?: NavigationRegionItemDisplay;
  area: 'header' | 'footer';
  className?: string;
}) {
  const { actions, openActionMenuId, renderIcon } = useNavigation();
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);

  const type =
    action.type ??
    (action.menuRef !== undefined
      ? 'menu'
      : action.route !== undefined
        ? 'route'
        : 'action');
  const resolvedDisplay =
    display ?? (type === 'profile' ? 'full' : 'icon');
  const label = action.label ?? id;
  const menuId = action.menuRef;
  const menuOpen = menuId !== undefined && openActionMenuId === menuId;

  const handleClick = (event: MouseEvent<HTMLElement>) => {
    if (action.disabled === true) {
      event.preventDefault();
      return;
    }
    if (menuId !== undefined) {
      if (menuOpen) {
        actions.closeActionMenu();
      } else {
        actions.openActionMenu(menuId);
      }
      return;
    }
    if (type === 'route' && action.route !== undefined) {
      actions.navigate(event, { id, label: action.label }, action.route);
      return;
    }
    if (type === 'action' || type === 'profile') {
      actions.triggerAction(id, action);
    }
  };

  const showIcon =
    resolvedDisplay !== 'label' &&
    action.icon !== undefined &&
    renderIcon !== undefined;
  const showLabel =
    resolvedDisplay === 'icon-label' || resolvedDisplay === 'label';

  const buttonContent: ReactNode =
    type === 'profile' ? (
      <ProfileContent display={resolvedDisplay} fallbackLabel={label} />
    ) : (
      <>
        {showIcon ? (
          <span className="flex shrink-0 items-center justify-center [&_svg]:size-(--navigation-icon-size)">
            {renderIcon?.(action.icon!)}
          </span>
        ) : null}
        {showLabel ? (
          <span className="min-w-0 flex-1 truncate">{label}</span>
        ) : null}
      </>
    );

  const isProfileFull = type === 'profile' && resolvedDisplay === 'full';
  const button = (
    <button
      ref={setAnchor}
      type="button"
      data-slot="navigation-action-item"
      data-action={id}
      data-display={resolvedDisplay}
      aria-label={showLabel || isProfileFull ? undefined : label}
      aria-haspopup={menuId !== undefined ? 'menu' : undefined}
      aria-expanded={menuId !== undefined ? menuOpen : undefined}
      aria-disabled={action.disabled === true ? 'true' : undefined}
      onClick={handleClick}
      className={cn(
        'flex w-full min-w-0 cursor-pointer items-center gap-2 rounded-(--navigation-item-radius) px-(--navigation-item-padding-x) text-[length:var(--navigation-font-size)] text-(--navigation-foreground) outline-none transition-colors select-none hover:bg-(--navigation-item-hover-background) hover:text-(--navigation-item-hover-foreground) focus-visible:ring-[3px] focus-visible:ring-ring',
        resolvedDisplay === 'icon' || resolvedDisplay === 'avatar'
          ? 'size-(--navigation-row-height) justify-center px-0'
          : 'min-h-(--navigation-row-height) py-1',
        action.disabled === true && 'pointer-events-none opacity-50',
        menuOpen &&
          'bg-(--navigation-item-active-background) text-(--navigation-item-active-foreground)',
        className,
      )}
    >
      {buttonContent}
    </button>
  );

  const withTooltip =
    !showLabel && !isProfileFull ? (
      <Tooltip disabled={menuOpen}>
        <TooltipTrigger render={button} delay={0} />
        <TooltipContent side="right" sideOffset={8}>
          {label}
        </TooltipContent>
      </Tooltip>
    ) : (
      button
    );

  return (
    <>
      {withTooltip}
      {menuOpen && anchor !== null && menuId !== undefined ? (
        <NavigationActionMenuPopover
          menuId={menuId}
          anchor={anchor}
          area={area}
          onClose={() => actions.closeActionMenu()}
        />
      ) : null}
    </>
  );
}

/** 个人信息三态：avatar 仅头像 / name 头像+用户名 / full 双行完整信息 */
function ProfileContent({
  display,
  fallbackLabel,
}: {
  display: NavigationRegionItemDisplay;
  fallbackLabel: string;
}) {
  const { profile } = useNavigation();
  const name = profile?.name ?? fallbackLabel;
  const monogram = Array.from(name.trim())[0] ?? '?';

  const avatar = (
    <Avatar className="size-7">
      {profile?.avatar !== undefined ? (
        <AvatarImage src={profile.avatar} alt="" />
      ) : null}
      <AvatarFallback className="text-xs">{monogram}</AvatarFallback>
    </Avatar>
  );

  if (display === 'avatar') {
    return avatar;
  }
  return (
    <>
      {avatar}
      <span className="flex min-w-0 flex-1 flex-col text-start">
        <span className="truncate font-medium">{name}</span>
        {display === 'full' && profile?.email !== undefined ? (
          <span className="truncate text-xs text-muted-foreground">
            {profile.email}
          </span>
        ) : null}
      </span>
    </>
  );
}
