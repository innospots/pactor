/**
 * Accordion 结构：一级模块为折叠节，`single | multiple` 由 Provider 的
 * 互斥展开逻辑控制；active 模块初始展开由 Provider 在初始化 / activePath
 * 变化时并入展开集合。子级复用 Tree 渲染（支持 list / tree / 嵌套分组）。
 */
import { cn } from '../../../lib/utils.js';
import { useNavigation } from '../provider.js';
import type {
  NavigationItem,
  NavigationItemDisplay,
  NavigationItemDisplayDirection,
} from '../types.js';
import { NavigationGroup } from './group.js';
import { NavigationMenuItem } from './menu-item.js';
import { NavigationTreeMenu } from './tree.js';

export interface NavigationAccordionMenuProps {
  items: NavigationItem[];
  display?: NavigationItemDisplay;
  direction?: NavigationItemDisplayDirection;
  className?: string;
}

export function NavigationAccordionMenu({
  items,
  display,
  direction,
  className,
}: NavigationAccordionMenuProps) {
  const { config, isExpanded } = useNavigation();
  const accordion = config.expanded.presentation.accordion;

  return (
    <div
      data-slot="navigation-accordion"
      data-mode={accordion.mode}
      data-style={accordion.style}
      className={cn(
        'flex flex-col',
        accordion.style === 'divider'
          ? 'gap-0'
          : 'gap-(--navigation-group-gap)',
        accordion.style === 'card' && 'gap-(--navigation-item-gap)',
        className,
      )}
    >
      {items.map((item) => {
        if (item.type === 'group') {
          return (
            <NavigationGroup key={item.id} item={item}>
              <NavigationTreeMenu
                items={item.children ?? []}
                depth={1}
                display={display}
                direction={direction}
              />
            </NavigationGroup>
          );
        }
        const children = item.children ?? [];
        const expanded = children.length > 0 && isExpanded(item.id);
        return (
          <div
            key={item.id}
            data-slot="navigation-accordion-section"
            data-expanded={String(expanded)}
            className={cn(
              'flex flex-col gap-(--navigation-item-gap)',
              accordion.style === 'divider' &&
                'border-b border-(--navigation-border) py-1 last:border-b-0',
              accordion.style === 'card' &&
                'rounded-lg border border-(--navigation-border) bg-(--navigation-panel-background) p-1',
            )}
          >
            <NavigationMenuItem
              item={item}
              display={display}
              direction={direction}
            />
            {children.length > 0 && expanded ? (
              <div
                data-slot="navigation-accordion-panel"
                className="flex flex-col gap-(--navigation-item-gap)"
              >
                <NavigationTreeMenu
                  items={children}
                  depth={1}
                  display={display}
                  direction={direction}
                />
              </div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
