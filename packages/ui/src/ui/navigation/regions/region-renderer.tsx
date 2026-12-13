/**
 * 区域渲染器：按 `regions.header / footer` 的分状态配置排列固定区域。
 * 支持 Row / Column 嵌套、分隔线与动作引用（ref）；未配置的状态回退到
 * 另一状态的列表。同一动作 id 在不同状态可改变位置、顺序与展示方式，
 * 不重复注册。
 */
import type { ReactNode } from 'react';

import { cn } from '../../../lib/utils.js';
import { NavigationActionItem } from '../actions/action-item.js';
import { useNavigation } from '../provider.js';
import type { NavigationRegionNode } from '../types.js';

export interface NavigationRegionProps {
  area: 'header' | 'footer';
  /** 保留 ref 内容：brand → Header 内容；content → Footer 内容 */
  reserved?: { brand?: ReactNode; content?: ReactNode };
  className?: string;
}

export function NavigationRegion({
  area,
  reserved,
  className,
}: NavigationRegionProps) {
  const { config, displayState, overlayState } = useNavigation();
  const region = config.regions[area];
  if (region === undefined) {
    return null;
  }
  // Rail 与收起态共用 collapsed 列表；未配置的状态回退另一状态。
  // Rail 一级自身撑开（overlayState='primary'）时按展开态排列（设计规范
  // §06 的 primaryExpanded 区域配置）。
  const compact =
    displayState !== 'expanded' ||
    (config.layout === 'rail' && overlayState !== 'primary');
  const nodes = (compact ? region.collapsed : region.expanded) ??
    (compact ? region.expanded : region.collapsed);
  if (nodes === undefined || nodes.length === 0) {
    return null;
  }
  return (
    <div
      data-slot="navigation-region"
      data-area={area}
      data-state={compact ? 'collapsed' : 'expanded'}
      className={cn('flex min-w-0 flex-col gap-1', className)}
    >
      {nodes.map((node, index) => (
        <RegionNode key={index} node={node} area={area} reserved={reserved} direction="column" />
      ))}
    </div>
  );
}

function RegionNode({
  node,
  area,
  reserved,
  direction,
}: {
  node: NavigationRegionNode;
  area: 'header' | 'footer';
  reserved?: { brand?: ReactNode; content?: ReactNode };
  /** 父容器方向（分隔线朝向） */
  direction: 'row' | 'column';
}) {
  if ('divider' in node) {
    return (
      <div
        role="separator"
        aria-orientation={direction === 'row' ? 'vertical' : 'horizontal'}
        className={
          direction === 'row'
            ? 'mx-0.5 w-px self-stretch bg-(--navigation-border)'
            : 'mx-1 my-0.5 h-px bg-(--navigation-border)'
        }
      />
    );
  }
  if ('layout' in node) {
    return (
      <div
        className={cn(
          'flex min-w-0 gap-1',
          node.layout === 'row' ? 'flex-row items-center' : 'flex-col',
        )}
      >
        {node.items.map((child, index) => (
          <RegionNode
            key={index}
            node={child}
            area={area}
            reserved={reserved}
            direction={node.layout}
          />
        ))}
      </div>
    );
  }
  return (
    <div
      className="flex min-w-0"
      style={node.flex !== undefined ? { flex: node.flex } : undefined}
    >
      <NavigationActionItem
        id={node.ref}
        display={node.display}
        area={area}
        reserved={reserved}
      />
    </div>
  );
}
