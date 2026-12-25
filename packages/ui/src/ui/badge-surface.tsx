import { X } from 'lucide-react';
import { isValidElement, useEffect, useState } from 'react';
import type { HTMLAttributes, ReactNode } from 'react';

import { cn } from '../lib/utils.js';

export type BadgeTone = 'neutral' | 'success' | 'info' | 'warning' | 'danger';
export type BadgeSize = 'sm' | 'md' | 'lg';
export type BadgeColor =
  | 'teal'
  | 'sky'
  | 'orchid'
  | 'violet'
  | 'rose'
  | 'amber';
export type BadgeVariant =
  | 'default'
  | 'secondary'
  | 'destructive'
  | 'outline';

export interface BadgeSurfaceProps
  extends Omit<HTMLAttributes<HTMLSpanElement>, 'color'> {
  children?: ReactNode;
  /** 状态语义色调（软色调底色 + 同色文字）；与 color 同时给出时 color 优先 */
  tone?: BadgeTone;
  /** 分类色（teal / sky / orchid / violet / rose / amber），用于方法标签等非状态类别 */
  color?: BadgeColor;
  /** 尺寸：sm 高 20px/11px 字，md 高 24px/12px 字，lg 高 28px/14px 字（缺省 md） */
  size?: BadgeSize;
  /** 前置图标（aria-hidden，按尺寸缩放到 12/14/16px；设置时忽略 dot） */
  icon?: ReactNode;
  /** 前置状态点（与 tone/color 同色；icon 存在时忽略） */
  dot?: boolean;
  /** 色调细描边 */
  outline?: boolean;
  /** 全圆角胶囊端（缺省 5/6/7px 圆角） */
  pill?: boolean;
  /** 渲染移除按钮；点击触发 onRemove（徽标列表由调用方维护，组件不自行卸载） */
  onRemove?: () => void;
  /** 移除按钮的无障碍名称 */
  removeLabel?: string;
  /** 兼容原有 shadcn 变体；仅在未传 tone 与 color 时生效 */
  variant?: BadgeVariant;
}

const LEGACY_VARIANT_CLASS: Record<BadgeVariant, string> = {
  default: 'border-transparent bg-primary text-primary-foreground',
  secondary: 'border-transparent bg-secondary text-secondary-foreground',
  destructive:
    'border-transparent bg-destructive text-destructive-foreground',
  outline: 'border-border text-foreground',
};

const SIZE_CLASS: Record<
  BadgeSize,
  { root: string; icon: string; dot: string; withIcon: string; remove: string }
> = {
  sm: {
    root: 'h-5 gap-1 px-2 text-[11px] rounded-[5px]',
    icon: 'size-3',
    dot: 'size-[5px]',
    withIcon: 'pl-1.5',
    remove: '-mr-1 size-3.5',
  },
  md: {
    root: 'h-6 gap-1.5 px-2.5 text-xs rounded-[6px]',
    icon: 'size-3.5',
    dot: 'size-1.5',
    withIcon: 'pl-2',
    remove: '-mr-1.5 size-4',
  },
  lg: {
    root: 'h-7 gap-1.5 px-3 text-sm rounded-[7px]',
    icon: 'size-4',
    dot: 'size-[7px]',
    withIcon: 'pl-2.5',
    remove: '-mr-1.5 size-[18px]',
  },
};

function iconKey(icon: ReactNode): string {
  if (!isValidElement(icon)) return 'icon';
  const type = icon.type as
    | string
    | { displayName?: string; name?: string };
  const props = icon.props as { name?: string } | null;
  const base =
    typeof type === 'string'
      ? type
      : (type.displayName ?? type.name ?? 'icon');
  return props?.name ? `${base}:${props.name}` : base;
}

/**
 * Arc 风格 Badge（https://uiarc.dev/components/badge）：
 * 五种状态 tone 软色调与六种分类 color（--tone-* 族，分类色优先于 tone）；
 * 尺寸 sm/md/lg、前置 icon / dot（icon 优先）、outline 细描边、pill 胶囊、
 * onRemove 移除按钮；字符串/数字文本变更时新文本带淡入上升切换，退场副本
 * aria-hidden 不干扰屏幕阅读器；CSS 动效受 pactor prefers-reduced-motion
 * 规则约束。未传 tone / color 时沿用原 variant 四档配色以兼容旧页面。
 */
export function BadgeSurface({
  children,
  tone,
  color,
  size = 'md',
  icon,
  dot = false,
  outline = false,
  pill = false,
  onRemove,
  removeLabel = 'Remove',
  variant = 'default',
  className,
  style,
  ...rest
}: BadgeSurfaceProps) {
  const isArc = tone !== undefined || color !== undefined;
  const text =
    typeof children === 'string' || typeof children === 'number'
      ? String(children)
      : null;
  const [swap, setSwap] = useState<{ current: string; previous: string | null }>(
    { current: text ?? '', previous: null },
  );

  if (text !== null && text !== swap.current) {
    setSwap({ current: text, previous: swap.current });
  }

  useEffect(() => {
    if (swap.previous === null) return undefined;
    const timer = setTimeout(() => {
      setSwap((current) =>
        current.previous !== null ? { ...current, previous: null } : current,
      );
    }, 180);
    return () => clearTimeout(timer);
  }, [swap.previous, text]);

  const sizes = SIZE_CLASS[size];
  const showDot = !icon && dot;
  const glyphKey = icon ? iconKey(icon) : '';
  const isOutline = outline || (!isArc && variant === 'outline');

  return (
    <span
      data-slot="badge"
      data-tone={isArc ? (tone ?? 'neutral') : undefined}
      data-color={isArc ? color : undefined}
      data-size={size}
      className={cn(
        'inline-flex w-fit shrink-0 items-center justify-center border leading-none font-medium whitespace-nowrap tabular-nums align-middle transition-[background-color,border-color,color] duration-150 select-none',
        'overflow-hidden',
        sizes.root,
        isArc ? 'pactor-badge-arc' : LEGACY_VARIANT_CLASS[variant],
        !isArc && isOutline && 'border',
        pill && 'rounded-full',
        (icon || showDot) && sizes.withIcon,
        onRemove && 'pr-1',
        className,
      )}
      style={style}
      {...rest}
    >
      {icon ? (
        <span
          key={glyphKey}
          aria-hidden="true"
          data-slot="badge-icon"
          className={cn(
            'inline-flex flex-none items-center justify-center [&_svg]:size-full [&_svg]:shrink-0',
            sizes.icon,
            isArc ? 'text-(--badge-mark)' : 'text-current',
          )}
        >
          {icon}
        </span>
      ) : showDot ? (
        <span
          aria-hidden="true"
          data-slot="badge-dot"
          className={cn(
            'block flex-none rounded-full',
            sizes.dot,
            isArc ? 'bg-(--badge-mark)' : 'bg-current',
          )}
        />
      ) : null}
      {text === null ? (
        children
      ) : (
        <span className="relative inline-flex items-center">
          {swap.previous !== null && swap.previous !== text ? (
            <span
              aria-hidden="true"
              data-slot="badge-label-outgoing"
              className="pointer-events-none absolute left-0 animate-out fade-out-0 duration-150"
            >
              {swap.previous}
            </span>
          ) : null}
          <span
            key={text}
            data-slot="badge-label"
            className="relative animate-in fade-in-0 slide-in-from-bottom-[2px] duration-150 ease-ui-out"
          >
            {text}
          </span>
        </span>
      )}
      {onRemove ? (
        <button
          type="button"
          data-slot="badge-remove"
          aria-label={removeLabel}
          className={cn(
            'inline-flex flex-none cursor-pointer items-center justify-center rounded-full opacity-70 transition-[opacity,background-color] duration-150 hover:bg-[color-mix(in_oklab,currentColor_14%,transparent)] hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-current',
            sizes.remove,
          )}
          onClick={(event) => {
            event.stopPropagation();
            onRemove();
          }}
        >
          <X className="size-3" strokeWidth={2} aria-hidden="true" />
        </button>
      ) : null}
    </span>
  );
}
