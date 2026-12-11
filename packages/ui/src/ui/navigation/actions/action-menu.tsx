/**
 * 固定功能菜单浮层：个人中心 / 系统设置等独立菜单，与业务浮层互斥。
 *
 * - 内容来自 Provider 的 `actionMenus` 资源：菜单头部、分组、分隔线、
 *   图标、描述、快捷键、禁用与危险动作确认；
 * - 菜单项支持路由（navigate）、子菜单（menuRef 入栈，可返回）与业务动作
 *   （action 经 `triggerAction` 回传宿主，不改变业务路由选中态）；
 * - 弹出位置按 `menu.placement` 分状态解析，缺省按触发点区域推导；
 * - Esc / 外部点击关闭并回归触发项焦点（Base UI Popover 行为）。
 */
import { ChevronLeftIcon, ChevronRightIcon } from 'lucide-react';
import { useState, type MouseEvent } from 'react';

import { cn } from '../../../lib/utils.js';
import { Popover, PopoverContent } from '../../popover.js';
import { useNavigation } from '../provider.js';
import type {
  NavigationActionMenu,
  NavigationActionMenuItem,
  NavigationActionMenuPlacement,
} from '../types.js';

export interface NavigationActionMenuPopoverProps {
  /** 打开的菜单 id（actionMenus 键） */
  menuId: string;
  /** 触发元素（锚点） */
  anchor: HTMLElement;
  /** 触发点所在区域（缺省弹出位置推导用） */
  area: 'header' | 'footer';
  /** 关闭（restoreFocus 时焦点回归触发项） */
  onClose: (restoreFocus: boolean) => void;
}

function parsePlacement(placement: NavigationActionMenuPlacement): {
  side: 'top' | 'right' | 'bottom' | 'left';
  align: 'start' | 'center' | 'end';
} {
  const [side, align] = placement.split('-') as [
    'top' | 'right' | 'bottom' | 'left',
    ('start' | 'end')?,
  ];
  return { side, align: align ?? 'center' };
}

export function NavigationActionMenuPopover({
  menuId,
  anchor,
  area,
  onClose,
}: NavigationActionMenuPopoverProps) {
  const { actionMenus, config, displayState } = useNavigation();
  /** 子菜单栈：menuRef 入栈，返回出栈；栈底为入口菜单 */
  const [stack, setStack] = useState<string[]>([menuId]);

  const currentId = stack[stack.length - 1] ?? menuId;
  const menu = actionMenus[currentId];
  const rootMenu = actionMenus[menuId];

  const stateKey =
    config.layout === 'rail'
      ? 'rail'
      : displayState === 'expanded'
        ? 'expanded'
        : 'collapsed';
  const placement = parsePlacement(
    rootMenu?.placement?.[stateKey] ??
      (area === 'header'
        ? 'bottom-start'
        : stateKey === 'expanded'
          ? 'top-start'
          : 'right-end'),
  );

  if (menu === undefined || rootMenu === undefined) {
    return null;
  }

  return (
    <Popover
      open
      onOpenChange={(open, details) => {
        if (!open) {
          onClose(details.reason === 'escape-key');
        }
      }}
    >
      <PopoverContent
        anchor={anchor}
        side={placement.side}
        align={placement.align}
        sideOffset={8}
        data-slot="navigation-action-menu"
        data-menu={menuId}
        style={{ width: rootMenu.width ?? '16rem' }}
        className="flex max-h-[70vh] flex-col overflow-hidden p-1.5"
      >
        <ActionMenuBody
          menu={menu}
          depth={stack.length}
          onPush={(id) => setStack((prev) => [...prev, id])}
          onBack={() => setStack((prev) => prev.slice(0, -1))}
          onClose={() => onClose(false)}
        />
      </PopoverContent>
    </Popover>
  );
}

function ActionMenuBody({
  menu,
  depth,
  onPush,
  onBack,
  onClose,
}: {
  menu: NavigationActionMenu;
  /** 栈深度（>1 显示返回） */
  depth: number;
  onPush: (menuId: string) => void;
  onBack: () => void;
  onClose: () => void;
}) {
  const { labels } = useNavigation();
  const showBack = depth > 1;
  return (
    <>
      {showBack || menu.title !== undefined ? (
        <div
          data-slot="navigation-action-menu-header"
          className="flex h-8 shrink-0 items-center gap-1 px-1"
        >
          {showBack ? (
            <button
              type="button"
              aria-label={labels.back}
              onClick={onBack}
              className="flex size-6 shrink-0 items-center justify-center rounded-(--navigation-item-radius) outline-none hover:bg-(--navigation-item-hover-background) focus-visible:ring-[3px] focus-visible:ring-ring"
            >
              <ChevronLeftIcon aria-hidden className="size-4" />
            </button>
          ) : null}
          {menu.title !== undefined ? (
            <span className="min-w-0 flex-1 truncate px-1 text-xs font-medium text-(--navigation-group-title)">
              {menu.title}
            </span>
          ) : null}
        </div>
      ) : null}
      <div className="min-h-0 flex-1 overflow-y-auto">
        {menu.groups.map((group, groupIndex) => (
          <div key={group.label ?? groupIndex} role="group" aria-label={group.label}>
            {groupIndex > 0 ? (
              <div
                role="separator"
                className="mx-1 my-1 h-px bg-(--navigation-border)"
              />
            ) : null}
            {group.label !== undefined ? (
              <div className="px-2 pt-1.5 pb-1 text-xs font-medium text-(--navigation-group-title)">
                {group.label}
              </div>
            ) : null}
            <ul role="list" className="flex flex-col gap-0.5">
              {group.items.map((item, itemIndex) => (
                <li key={item.id ?? item.label ?? itemIndex}>
                  <ActionMenuRow
                    item={item}
                    onPush={onPush}
                    onClose={onClose}
                  />
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </>
  );
}

function ActionMenuRow({
  item,
  onPush,
  onClose,
}: {
  item: NavigationActionMenuItem;
  onPush: (menuId: string) => void;
  onClose: () => void;
}) {
  const { actions, actionMenus, labels, renderIcon } = useNavigation();
  const disabled = item.disabled === true;
  const hasSubmenu =
    item.menuRef !== undefined && actionMenus[item.menuRef] !== undefined;

  const handleClick = (event: MouseEvent<HTMLButtonElement>) => {
    if (disabled) {
      return;
    }
    if (hasSubmenu) {
      onPush(item.menuRef!);
      return;
    }
    if (item.confirm !== undefined && item.confirm !== false) {
      const text =
        typeof item.confirm === 'string' ? item.confirm : labels.confirmAction;
      if (typeof window === 'undefined' || !window.confirm(text)) {
        return;
      }
    }
    if (item.route !== undefined) {
      actions.navigate(event, { id: item.id ?? item.route, label: item.label }, item.route);
      return;
    }
    if (item.action !== undefined) {
      actions.triggerAction(item.id ?? item.action, {
        type: 'action',
        action: item.action,
        label: item.label,
        icon: item.icon,
      });
    }
    onClose();
  };

  return (
    <button
      type="button"
      data-slot="navigation-action-menu-item"
      data-danger={item.danger === true ? '' : undefined}
      disabled={disabled}
      aria-haspopup={hasSubmenu ? 'menu' : undefined}
      onClick={handleClick}
      className={cn(
        'flex w-full min-w-0 cursor-pointer items-center gap-2 rounded-(--navigation-item-radius) px-2 py-1.5 text-start text-[length:var(--navigation-font-size)] outline-none transition-colors select-none focus-visible:ring-[3px] focus-visible:ring-ring',
        item.danger === true
          ? 'text-destructive hover:bg-destructive/10'
          : 'hover:bg-(--navigation-item-hover-background) hover:text-(--navigation-item-hover-foreground)',
        disabled && 'pointer-events-none opacity-50',
      )}
    >
      {item.icon !== undefined && renderIcon !== undefined ? (
        <span className="flex shrink-0 items-center justify-center [&_svg]:size-(--navigation-icon-size)">
          {renderIcon(item.icon)}
        </span>
      ) : null}
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate">{item.label}</span>
        {item.description !== undefined ? (
          <span className="truncate text-xs text-muted-foreground">
            {item.description}
          </span>
        ) : null}
      </span>
      {item.shortcut !== undefined ? (
        <kbd className="ms-auto shrink-0 text-xs text-muted-foreground">
          {item.shortcut}
        </kbd>
      ) : null}
      {hasSubmenu ? (
        <ChevronRightIcon aria-hidden className="ms-auto size-4 shrink-0 text-muted-foreground" />
      ) : null}
    </button>
  );
}
