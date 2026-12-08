import type { ReactNode } from 'react';

import { cn } from '../../../lib/utils.js';

export interface PageHeaderProps {
  /** 页面标题（DTO 文案已由服务端本地化） */
  title?: ReactNode;
  /** 页面副标题 / 说明，可选 */
  description?: ReactNode;
  /** 通用：根节点 class */
  className?: string;
  /** 操作区容器 class（右侧按钮组） */
  actionsClassName?: string;
  /** 右侧操作区（DSL 子树：按钮、日期选择器等） */
  children?: ReactNode;
}

/**
 * 页面标准头部（全站统一）。
 *
 * 结构固定为「标题 + 可选说明」在左、操作区在右；窄屏自动换行，
 * 操作区整体落到下一行。标题层级固定为 h1，字号/字重走语义令牌，
 * 页面不再各自拼 `Typography` 或自定义顶栏。
 */
export function PageHeader({
  title,
  description,
  className,
  actionsClassName,
  children,
}: PageHeaderProps) {
  return (
    <header
      data-slot="page-header"
      className={cn(
        'flex flex-wrap items-start justify-between gap-x-6 gap-y-3',
        className,
      )}
    >
      <div className="min-w-0 space-y-1">
        {title ? (
          <h1 className="text-xl font-semibold tracking-tight text-foreground">{title}</h1>
        ) : null}
        {description ? (
          <p className="text-sm leading-6 text-muted-foreground">{description}</p>
        ) : null}
      </div>
      {children ? (
        <div
          className={cn(
            'flex flex-wrap items-center justify-end gap-2',
            // 操作区控件按内容宽度排布：覆盖控件自身的 w-full（如 DatePicker 触发器）
            '[&>*]:w-auto [&>*]:shrink-0',
            actionsClassName,
          )}
        >
          {children}
        </div>
      ) : null}
    </header>
  );
}
