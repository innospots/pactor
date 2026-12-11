/**
 * 页面级二级导航：当前 activeModule 的子菜单，属于持久页面结构。
 *
 * - 只跟随 `activeModuleId`（路由推导），绝不跟随浮层高亮
 *   `highlightedModuleId`；手动收起页面侧栏改变业务布局，临时浮层不影响；
 * - `sidebar`：树形 / 手风琴 / 分组 / 列表，三级宽度，可配置手动收起
 *   （收起为窄条，可恢复）；
 * - `top`：横向菜单，含子级的项以点击下拉展示；
 * - 无 active 子菜单或 `position: 'none'` 时不渲染。
 */
import { ChevronDownIcon, PanelLeftCloseIcon, PanelLeftOpenIcon } from 'lucide-react';
import { useState } from 'react';

import { cn } from '../../../lib/utils.js';
import { Popover, PopoverContent, PopoverTrigger } from '../../popover.js';
import { navigationAppearanceDataProps } from '../appearance.js';
import { NavigationAccordionMenu } from '../menus/accordion.js';
import { NavigationMenuItem } from '../menus/menu-item.js';
import { NavigationTreeMenu } from '../menus/tree.js';
import { useNavigation } from '../provider.js';
import type { NormalizedNavigationItem } from '../config.js';

export interface NavigationPageNavigationProps {
  className?: string;
}

export function NavigationPageNavigation({
  className,
}: NavigationPageNavigationProps) {
  const { activeModuleId, config, index, labels, size } = useNavigation();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  const pageNav = config.pageNavigation;
  const module =
    activeModuleId !== null ? index.get(activeModuleId)?.item : undefined;
  const children = module?.children ?? [];

  if (pageNav.position === 'none' || children.length === 0) {
    return null;
  }

  if (pageNav.position === 'top') {
    return (
      <nav
        data-slot="navigation-page-top"
        aria-label={module?.label ?? labels.label}
        className={cn(
          'flex h-11 shrink-0 items-center gap-1 overflow-x-auto border-b border-(--navigation-border) bg-(--navigation-background) px-2',
          className,
        )}
      >
        {children.map((child) =>
          (child.children?.length ?? 0) > 0 ? (
            <PageTopDropdown key={child.id} item={child} />
          ) : (
            <NavigationMenuItem
              key={child.id}
              item={child}
              display="icon-label"
              direction="horizontal"
              showExpandIndicator={false}
              className="w-auto shrink-0"
            />
          ),
        )}
      </nav>
    );
  }

  // sidebar：收起为窄条（仅恢复按钮），展开为面板宽度
  if (sidebarCollapsed) {
    return (
      <div
        data-slot="navigation-page-sidebar"
        data-state="collapsed"
        className={cn(
          'flex w-11 shrink-0 flex-col items-center border-e border-(--navigation-border) bg-(--navigation-background) py-2',
          className,
        )}
      >
        <button
          type="button"
          aria-label={labels.expand}
          onClick={() => setSidebarCollapsed(false)}
          className="flex size-8 items-center justify-center rounded-(--navigation-item-radius) text-(--navigation-foreground) outline-none hover:bg-(--navigation-item-hover-background) focus-visible:ring-[3px] focus-visible:ring-ring"
        >
          <PanelLeftOpenIcon aria-hidden className="size-4" />
        </button>
      </div>
    );
  }

  const presentation = pageNav.presentation;
  return (
    <aside
      data-slot="navigation-page-sidebar"
      data-size={pageNav.size ?? size}
      data-density={config.appearance.density}
      {...navigationAppearanceDataProps(config)}
      aria-label={module?.label ?? labels.label}
      className={cn(
        'flex w-(--navigation-panel-width) shrink-0 flex-col overflow-hidden border-e border-(--navigation-border) bg-(--navigation-background) text-(--navigation-foreground)',
        className,
      )}
    >
      <div
        data-slot="navigation-page-sidebar-header"
        className="flex h-(--navigation-row-height) shrink-0 items-center gap-1 px-(--navigation-item-padding-x)"
      >
        <span className="min-w-0 flex-1 truncate text-xs font-medium text-(--navigation-group-title)">
          {module?.label}
        </span>
        {pageNav.collapsible ? (
          <button
            type="button"
            aria-label={labels.collapse}
            onClick={() => setSidebarCollapsed(true)}
            className="flex size-6 shrink-0 items-center justify-center rounded-(--navigation-item-radius) outline-none hover:bg-(--navigation-item-hover-background) focus-visible:ring-[3px] focus-visible:ring-ring"
          >
            <PanelLeftCloseIcon aria-hidden className="size-4" />
          </button>
        ) : null}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-2">
        {presentation === 'accordion' ? (
          <NavigationAccordionMenu items={children} />
        ) : presentation === 'list' ? (
          <ul role="list" className="flex flex-col gap-(--navigation-item-gap)">
            {children
              .flatMap((child) =>
                child.type === 'group' ? (child.children ?? []) : [child],
              )
              .map((child) => (
                <li key={child.id}>
                  <NavigationMenuItem
                    item={child}
                    parentAction="navigate"
                    showExpandIndicator={false}
                  />
                </li>
              ))}
          </ul>
        ) : (
          <NavigationTreeMenu items={children} depth={0} />
        )}
      </div>
    </aside>
  );
}

/** 顶部横向菜单中含子级的项：点击打开下拉（不跳转父级） */
function PageTopDropdown({ item }: { item: NormalizedNavigationItem }) {
  const [open, setOpen] = useState(false);
  const { isActive } = useNavigation();

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <button
            type="button"
            data-slot="navigation-item"
            data-active={isActive(item.id) ? '' : undefined}
            aria-expanded={open}
            aria-haspopup="menu"
            className={cn(
              'flex h-(--navigation-row-height) w-auto shrink-0 cursor-pointer items-center gap-1 rounded-(--navigation-item-radius) px-(--navigation-item-padding-x) text-[length:var(--navigation-font-size)] outline-none transition-colors select-none hover:bg-(--navigation-item-hover-background) focus-visible:ring-[3px] focus-visible:ring-ring',
              isActive(item.id) &&
                'bg-(--navigation-item-active-background) font-medium text-(--navigation-item-active-foreground)',
            )}
          >
            <span className="truncate">{item.shortLabel ?? item.label ?? item.id}</span>
            <ChevronDownIcon
              aria-hidden
              className={cn(
                'size-4 shrink-0 text-muted-foreground transition-transform',
                open && 'rotate-180',
              )}
            />
          </button>
        }
      />
      <PopoverContent
        side="bottom"
        align="start"
        sideOffset={4}
        data-slot="navigation-panel"
        className="max-h-[70vh] min-w-48 overflow-y-auto p-1.5"
      >
        <NavigationTreeMenu items={item.children ?? []} depth={0} />
      </PopoverContent>
    </Popover>
  );
}
