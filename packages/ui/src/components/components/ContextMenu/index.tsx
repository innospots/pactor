import type { CSSProperties, ReactNode } from 'react';
import { useI18n } from '@pactor-app/runtime';

import { ContextMenuSurface } from '../../../ui/context-menu-surface.js';
import { Icon } from '../Icon/index.js';

/** 菜单项；danger / destructive 项以 destructive 语义呈现 */
export interface ContextMenuItemData {
  label: string;
  /** 选中事件值，缺省回退 id 或 label */
  value?: string;
  /** 菜单项唯一标识（缺省取 value 或 label） */
  id?: string;
  disabled?: boolean;
  /** 危险操作项（标红并以淡红高亮） */
  danger?: boolean;
  /** danger 的语义别名（uiarc 契约） */
  destructive?: boolean;
  /** 勾选态；提供该字段时按复选菜单项呈现，勾选后不自动关闭 */
  checked?: boolean;
  /** 图标名（Icon 白名单，kebab/Pascal 均可），渲染于文字前 */
  icon?: string;
}

export interface ContextMenuProps {
  /** 菜单项（可含表达式解析后的数组） */
  items?: ContextMenuItemData[];
  /** 选中事件，传出选中项 value */
  onSelect?: (value: string) => void;
  /** 右键作用区域（DSL 子树，经 Renderer children 机制渲染） */
  children?: ReactNode;
  /** 触发区域与菜单的无障碍名称（缺省 i18n：右键菜单 / Context menu） */
  label?: string;
  /** 左键点击 / 触摸轻点目标时也打开菜单（缺省 true，参考 uiarc）；false 则仅右键与键盘打开 */
  openOnClick?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** 通用：菜单弹出内容根节点 class（与内置样式合并） */
  className?: string;
  /** 通用：菜单弹出内容根节点内联样式（同 className 挂载规则） */
  style?: CSSProperties;
  /** 触发区域容器的 class / 内联样式 */
  triggerClassName?: string;
  triggerStyle?: CSSProperties;
}

/**
 * ContextMenu 适配器（Arc 风格，参考 https://uiarc.dev/components/context-menu）：
 * children 为触发作用区域；右键在指针处弹出，缺省点击/触摸也可弹出（openOnClick=false 关闭）。
 * 菜单项点击触发 onSelect 并传出该项 value（缺省 id/label）；checked 项保持菜单展开。
 */
export function ContextMenu({
  items = [],
  onSelect,
  children,
  label,
  openOnClick = true,
  open,
  onOpenChange,
  className,
  style,
  triggerClassName,
  triggerStyle,
}: ContextMenuProps) {
  const { t } = useI18n();
  return (
    <ContextMenuSurface
      label={label ?? t('pactor.contextMenu.label')}
      openOnClick={openOnClick}
      open={open}
      onOpenChange={onOpenChange}
      className={className}
      style={style}
      triggerClassName={triggerClassName}
      triggerStyle={triggerStyle}
      items={items.map((item) => {
        const value = item.value ?? item.id ?? item.label;
        return {
          id: item.id ?? value,
          label: item.label,
          disabled: item.disabled,
          destructive: item.danger || item.destructive,
          checked: item.checked,
          icon: item.icon ? (
            <Icon name={item.icon} size="sm" />
          ) : undefined,
          onSelect: () => onSelect?.(value),
        };
      })}
    >
      {children}
    </ContextMenuSurface>
  );
}
