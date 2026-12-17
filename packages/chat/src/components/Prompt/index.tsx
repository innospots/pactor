import type { CSSProperties } from 'react';

import { cn } from '../../lib/utils.js';
import { Icon } from '@pactor-app/ui/components';

/** 顶部分类标签（图标 + 文案 + 颜色） */
export interface PromptCategory {
  label: string;
  /** 图标名（Icon 白名单） */
  icon?: string;
  /** 标签主色（CSS 颜色，作用于图标与文案；缺省主题 primary） */
  color?: string;
}

/** 右上角应用徽标：标识该卡片使用哪个已连接工具 */
export interface PromptAppBadge {
  name: string;
  /** 图标名（Icon 白名单），无 logo 时兜底 */
  icon?: string;
  /** 应用 logo 图片地址（优先于 icon） */
  logo?: string;
}

export interface PromptProps {
  /** 提示词标题 */
  title?: string;
  /** 补充描述 */
  description?: string;
  /** 前缀图标名（Icon 白名单）；紧凑布局（无 category / app）时使用 */
  icon?: string;
  /** 顶部分类标签（如图 Write / Code / Analyze / Plan） */
  category?: PromptCategory;
  /** 右上角应用徽标（如 Gmail / GitHub） */
  app?: PromptAppBadge;
  /** 点击传出值（缺省取 title） */
  value?: string;
  /** 禁用 */
  disabled?: boolean;
  /** 选择事件（Renderer 绑定 events.onSelect） */
  onSelect?: (value: string) => void;
  /** 通用：根节点 class（与内置样式合并） */
  className?: string;
  /** 通用：根节点内联样式 */
  style?: CSSProperties;
}

/**
 * Prompt 适配器（shadcn kit）：可复用提示词 / 任务入口卡片——
 * 标题 + 描述，点击经 onSelect 传出 value（缺省取 title）。
 * 两种形态：
 * - 紧凑：前缀 icon + 标题 + 描述（无 category / app 时）
 * - 起始卡：顶部分类标签（category，彩色图标 + 文案）+ 右上应用徽标
 *   （app，logo / 图标 + 名称），标题与描述整行排列
 */
export function Prompt({
  title,
  description,
  icon,
  category,
  app,
  value,
  disabled,
  onSelect,
  className,
  style,
}: PromptProps) {
  const hasHeader = category !== undefined || app !== undefined;

  if (!hasHeader) {
    return (
      <button
        type="button"
        data-slot="prompt"
        disabled={disabled}
        className={cn(
          'flex w-full cursor-pointer items-start gap-2.5 rounded-md border border-border p-3 text-left transition-colors hover:border-primary disabled:pointer-events-none disabled:opacity-50',
          className,
        )}
        style={style}
        onClick={() => onSelect?.(value ?? title ?? '')}
      >
        {icon ? (
          <span className="mt-0.5 shrink-0 text-primary">
            <Icon name={icon} size="sm" />
          </span>
        ) : null}
        <span className="min-w-0">
          <span data-slot="prompt-title" className="block text-sm font-medium">
            {title}
          </span>
          {description ? (
            <span data-slot="prompt-description" className="mt-0.5 block text-xs text-muted-foreground">
              {description}
            </span>
          ) : null}
        </span>
      </button>
    );
  }

  return (
    <button
      type="button"
      data-slot="prompt"
      disabled={disabled}
      className={cn(
        'flex w-full cursor-pointer flex-col gap-2 rounded-xl border border-border bg-card p-4 text-left shadow-sm transition-colors hover:border-primary/50 hover:bg-accent/40 disabled:pointer-events-none disabled:opacity-50',
        className,
      )}
      style={style}
      onClick={() => onSelect?.(value ?? title ?? '')}
    >
      <span className="flex items-center justify-between gap-2">
        {category ? (
          <span
            data-slot="prompt-category"
            className="inline-flex min-w-0 items-center gap-1.5"
            style={{ color: category.color ?? 'var(--primary)' }}
          >
            {category.icon ? (
              <Icon name={category.icon} size={14} />
            ) : null}
            <span className="truncate text-xs font-medium">{category.label}</span>
          </span>
        ) : (
          <span />
        )}
        {app ? (
          <span
            data-slot="prompt-app"
            className="inline-flex shrink-0 items-center gap-1.5 text-muted-foreground"
          >
            {app.logo ? (
              <img src={app.logo} alt="" aria-hidden="true" className="size-4 rounded-[4px] object-contain" />
            ) : app.icon ? (
              <Icon name={app.icon} size={14} />
            ) : null}
            <span className="text-xs font-medium">{app.name}</span>
          </span>
        ) : null}
      </span>
      <span data-slot="prompt-title" className="text-sm leading-5 font-semibold text-card-foreground">
        {title}
      </span>
      {description ? (
        <span data-slot="prompt-description" className="text-xs leading-5 text-muted-foreground">
          {description}
        </span>
      ) : null}
    </button>
  );
}
