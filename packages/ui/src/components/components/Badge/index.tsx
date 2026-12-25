import { useI18n } from '@pactor-app/runtime';
import type { CSSProperties } from 'react';

import {
  BadgeSurface,
  type BadgeColor,
  type BadgeSize,
  type BadgeTone,
  type BadgeVariant,
} from '../../../ui/badge-surface.js';
import { Icon } from '../Icon/index.js';

export type { BadgeVariant };

export interface BadgeProps {
  /** 徽标文本 */
  text?: string;
  /** 变体（旧四档配色：default / secondary / destructive / outline）；
   * 仅当未传 tone 与 color 时作为配色生效 */
  variant?: BadgeVariant;
  /** 状态语义色调（Arc 软色调：背景为浅色 tint，文字为同色系高对比墨色） */
  tone?: BadgeTone;
  /** 分类色（teal / sky / orchid / violet / rose / amber），用于 HTTP 方法、分类标签等；
   * 覆盖 tone，不用于表达成功/失败语义 */
  color?: BadgeColor;
  /** 尺寸档位：sm(20px 高) / md(24px) / lg(28px)，缺省 md */
  size?: BadgeSize;
  /** 前置图标名（Icon 白名单），渲染在文字前且按尺寸缩放；icon 优先于 dot */
  icon?: string;
  /** 是否显示前置状态点（与 tone/color 同色；icon 存在时忽略） */
  dot?: boolean;
  /** 是否叠加色调细描边 */
  outline?: boolean;
  /** 是否全圆角胶囊形态（缺省 false，使用 5/6/7px 圆角） */
  pill?: boolean;
  /** 移除回调；传入时在末尾渲染移除按钮，点击触发（不自行隐藏，由调用方更新列表） */
  onRemove?: () => void;
  /** 移除按钮的无障碍名称（缺省 i18n：移除 {text} / Remove {text}） */
  removeLabel?: string;
  /** 通用：根节点 class（与内置样式合并） */
  className?: string;
  /** 通用：根节点内联样式 */
  style?: CSSProperties;
}

/**
 * Badge 适配器：保留原 text / variant / className / style 契约（未传 tone/color 时
 * 保持原 variant 配色）；新增 Arc 风格 tone 软色调、分类 color、size、icon、dot、
 * outline、pill 与 onRemove。纯 React 宿主可从 `@pactor-app/ui/ui` 导入
 * `BadgeSurface` 并直接传 ReactNode children。
 */
export function Badge({
  text,
  variant = 'default',
  tone,
  color,
  size,
  icon,
  dot,
  outline,
  pill,
  onRemove,
  removeLabel,
  className,
  style,
}: BadgeProps) {
  const { t } = useI18n();
  return (
    <BadgeSurface
      variant={variant}
      tone={tone}
      color={color}
      size={size}
      icon={icon ? <Icon name={icon} size="sm" /> : undefined}
      dot={dot}
      outline={outline}
      pill={pill}
      onRemove={onRemove}
      removeLabel={
        removeLabel ?? t('pactor.badge.remove', { label: text ?? '' })
      }
      className={className}
      style={style}
    >
      {text}
    </BadgeSurface>
  );
}
