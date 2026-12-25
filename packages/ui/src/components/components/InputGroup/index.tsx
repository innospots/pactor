import type { CSSProperties, ReactNode } from 'react';

import { cn } from '../../../lib/utils.js';
import { InputGroup as ShadcnInputGroup } from '../../../ui/input-group.js';
import type { ControlSize } from '../../control-size.js';

export interface InputGroupProps {
  /** 通用：根节点 class（与内置样式合并） */
  className?: string;
  /** 通用：根节点内联样式 */
  style?: CSSProperties;
  /** 组合尺寸档位（控制外框高度与内部嵌入按钮高度），缺省 middle */
  size?: ControlSize;
  /** Input 与前后缀元素（Text / Button / Icon，渲染好的 ReactNode 或 DSL 子树） */
  children?: ReactNode;
}

/**
 * InputGroup 适配器（shadcn kit）：children 为 Input 与前后缀元素（Text / Button 等）
 * 组合成一体输入框。统一由外框承载描边、圆角与焦点环；内部 Input（含其外层包裹 span）
 * 拉伸填满剩余宽度与内高、去边框去自身背景；Text 作紧凑前后缀（首尾贴边、邻近输入框收小间隙）；
 * 按钮作为内嵌操作（四边留 4px 间距、圆角不贴死外框边），不破坏外部 SearchInput 等纯 UI 组合。
 */
export function InputGroup({ className, style, size = 'middle', children }: InputGroupProps) {
  return (
    <ShadcnInputGroup
      data-size={size}
      className={cn('pactor-input-group-box', className)}
      style={style}
    >
      {children}
    </ShadcnInputGroup>
  );
}
