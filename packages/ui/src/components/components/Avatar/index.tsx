import { useI18n } from '@pactor-app/runtime';
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
} from 'react';

import { cn } from '../../../lib/utils.js';
import {
  Avatar as ShadcnAvatar,
  AvatarFallback,
  AvatarImage,
} from '../../../ui/avatar.js';

/** 在线状态（右下角指示点） */
export type AvatarStatus = 'online' | 'busy' | 'away' | 'offline';

/** 头像形态：user 圆形；agent 方形（智能体 / 机器人） */
export type AvatarKind = 'user' | 'agent';

export type AvatarSize = 'sm' | 'md' | 'lg' | 'xl';

export interface AvatarProps {
  /** 图片地址 */
  src?: string;
  /** 图片替代文本 */
  alt?: string;
  /** 加载失败或缺省时的占位文本（如首字母）；缺省且传 name 时自动取 name 首字母 */
  fallback?: string;
  /** 姓名（新增，Arc 契约）：作为无障碍名称，并在未提供 fallback 时生成首字母兜底 */
  name?: string;
  /** 尺寸档位：sm 28px / md 36px / lg 48px / xl 88px；不传沿用默认控件尺寸 */
  size?: AvatarSize;
  /** 头像形态，缺省 user（圆形） */
  kind?: AvatarKind;
  /** 在线状态（提供时右下角展示状态点，支持 online / busy / away / offline） */
  status?: AvatarStatus;
  /** 通用：根节点 class（与内置样式合并） */
  className?: string;
  /** 通用：根节点内联样式 */
  style?: CSSProperties;
}

export interface AvatarGroupProps {
  /** 头像列表（按顺序展示前 max 个，其余聚合为 +N） */
  items?: AvatarProps[];
  /** items 的别名（Arc 契约 members），与 items 同时给出时 items 优先 */
  members?: AvatarProps[];
  /** 最多展示数量（缺省 4；0 表示全部聚合） */
  max?: number;
  /** 尺寸（缺省 md：36px） */
  size?: 'sm' | 'md' | 'lg';
  /** 分组无障碍名称（缺省 i18n：团队成员 / Team members） */
  label?: string;
  /** 通用：根节点 class（与内置样式合并） */
  className?: string;
  /** 通用：根节点内联样式 */
  style?: CSSProperties;
}

const STATUS_CLASS: Record<AvatarStatus, string> = {
  online: 'bg-success',
  busy: 'bg-destructive',
  away: 'bg-warning',
  offline: 'bg-muted-foreground',
};

const SIZE_CLASS: Record<AvatarSize, string> = {
  sm: 'size-7',
  md: 'size-9',
  lg: 'size-12',
  xl: 'size-[88px]',
};

const FALLBACK_TEXT_CLASS: Record<AvatarSize, string> = {
  sm: 'text-[10px]',
  md: 'text-xs',
  lg: 'text-sm',
  xl: 'text-xl',
};

const STATUS_DOT_CLASS: Record<AvatarSize, string> = {
  sm: 'size-2 right-0 bottom-0 ring-[1.5px]',
  md: 'size-2.5 right-0 bottom-0 ring-2',
  lg: 'size-3 right-0 bottom-0 ring-2',
  xl: 'size-3.5 right-1 bottom-1 ring-2',
};

const GROUP_HEIGHT_CLASS = {
  sm: 'h-7',
  md: 'h-9',
  lg: 'h-12',
} as const;

const OVERFLOW_SIZE_CLASS = {
  sm: 'size-7 text-[10px]',
  md: 'size-9 text-xs',
  lg: 'size-12 text-sm',
} as const;

const SHOW_TIP_DELAY_MS = 60;
const HIDE_TIP_DELAY_MS = 90;

/** Arc 首字母规则：前 2 个空格分词各取首字符并大写（中英文均适用） */
function initialsOf(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => Array.from(part)[0]?.toUpperCase() ?? '')
    .join('');
}

/**
 * Avatar 适配器（Arc 风格参考 https://uiarc.dev/components/avatar）：
 * 保留 src / alt / fallback / kind / status 原契约，新增 name（自动首字母兜底
 * 与整体 role="img" aria-label）与 size 四档尺寸；图片加载完成后淡入；
 * status 状态点按尺寸缩放并在 name 提供时并入根节点可读标签（不重复朗读）。
 */
export function Avatar({
  src,
  alt,
  fallback,
  name,
  size,
  kind = 'user',
  status,
  className,
  style,
}: AvatarProps) {
  const { t } = useI18n();
  const square = kind === 'user' ? false : true;
  const shapeRadius = square ? 'rounded-md' : 'rounded-full';
  const fallbackText = fallback ?? (name ? initialsOf(name) : undefined);
  const statusText = status ? t(`pactor.avatar.${status}`) : undefined;

  return (
    <ShadcnAvatar
      data-kind={kind}
      data-status={status}
      data-size={size}
      role={name ? 'img' : undefined}
      aria-label={
        name ? (statusText ? `${name}, ${statusText}` : name) : undefined
      }
      className={cn(
        'inline-flex items-center justify-center border border-border bg-muted font-medium text-foreground',
        square && 'rounded-md',
        status && 'overflow-visible',
        size && SIZE_CLASS[size],
        className,
      )}
      style={style}
    >
      {src ? (
        <AvatarImage
          src={src}
          alt={alt ?? ''}
          aria-hidden={name ? true : undefined}
          className={cn(
            'aspect-square size-full object-cover animate-in fade-in-0 duration-300',
            shapeRadius,
          )}
        />
      ) : null}
      <AvatarFallback
        className={cn(
          'bg-transparent text-current font-medium',
          square && 'rounded-md',
          size && FALLBACK_TEXT_CLASS[size],
        )}
      >
        {fallbackText}
      </AvatarFallback>
      {status ? (
        <span
          data-slot="avatar-status"
          data-status={status}
          role={name ? undefined : 'img'}
          aria-label={name ? undefined : statusText}
          aria-hidden={name ? true : undefined}
          className={cn(
            'absolute z-10 rounded-full ring-background animate-in zoom-in-75 fade-in-0 duration-150',
            STATUS_DOT_CLASS[size ?? 'md'],
            STATUS_CLASS[status],
          )}
        />
      ) : null}
    </ShadcnAvatar>
  );
}

/**
 * AvatarGroup 头像组（Arc 风格参考 https://uiarc.dev/components/avatar-group）：
 * 重叠叠放前 max 个头像并聚合剩余为 +N（role="img" 可读标签与数字切换过渡）；
 * 悬停仅在精细指针下加粗当前头像外环，并显示一个在栈内平滑滑动的共享姓名气泡
 * （60ms 悬停意图延迟、90ms 跨头像宽限，不引起布局位移）。支持 items / members
 * 两种入参；已注册为 DSL 组件（type: AvatarGroup），同时保留 React 直用。
 */
export function AvatarGroup({
  items,
  members,
  max = 4,
  size = 'md',
  label,
  className,
  style,
}: AvatarGroupProps) {
  const { t } = useI18n();
  const list = items ?? members ?? [];
  const limit = Math.max(0, max);
  const visible = list.slice(0, limit);
  const rest = Math.max(0, list.length - visible.length);

  const [countState, setCountState] = useState({
    value: rest,
    direction: 1,
  });
  if (countState.value !== rest) {
    setCountState({
      value: rest,
      direction: rest > countState.value ? 1 : -1,
    });
  }

  const groupRef = useRef<HTMLDivElement | null>(null);
  const tipTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [tip, setTip] = useState({ name: '', center: 0, visible: false });

  useEffect(() => {
    return () => {
      if (tipTimerRef.current) clearTimeout(tipTimerRef.current);
    };
  }, []);

  function clearTipTimer() {
    if (tipTimerRef.current) {
      clearTimeout(tipTimerRef.current);
      tipTimerRef.current = null;
    }
  }

  function scheduleHideTip() {
    clearTipTimer();
    tipTimerRef.current = setTimeout(() => {
      setTip((current) => ({ ...current, visible: false }));
    }, HIDE_TIP_DELAY_MS);
  }

  function onSlotPointerEnter(
    event: ReactPointerEvent<HTMLSpanElement>,
    name: string,
  ) {
    if (event.pointerType !== 'mouse' || !name) {
      scheduleHideTip();
      return;
    }
    clearTipTimer();
    const groupBox = groupRef.current?.getBoundingClientRect();
    const faceBox = event.currentTarget.getBoundingClientRect();
    if (!groupBox) return;
    const center = faceBox.left - groupBox.left + faceBox.width / 2;
    if (tip.visible) {
      setTip({ name, center, visible: true });
    } else {
      setTip({ name, center, visible: false });
      tipTimerRef.current = setTimeout(() => {
        setTip({ name, center, visible: true });
      }, SHOW_TIP_DELAY_MS);
    }
  }

  const groupLabel = label ?? t('pactor.avatarGroup.label');

  return (
    <div
      ref={groupRef}
      data-slot="avatar-group"
      role="group"
      aria-label={groupLabel}
      className={cn(
        'relative inline-flex select-none items-center pl-1.5',
        GROUP_HEIGHT_CLASS[size],
        className,
      )}
      style={style}
      onPointerLeave={(event) => {
        if (event.pointerType === 'mouse') scheduleHideTip();
      }}
    >
      {visible.map((item, index) => (
        <span
          key={item.name ?? index}
          data-slot="avatar-group-item"
          className="relative inline-flex items-center"
          onPointerEnter={(event) =>
            onSlotPointerEnter(
              event,
              item.name ?? item.alt ?? item.fallback ?? '',
            )
          }
          onPointerLeave={(event) => {
            if (event.pointerType === 'mouse') scheduleHideTip();
          }}
        >
          <span
            data-slot="avatar-group-lift"
            className="inline-flex -ml-1.5 rounded-full ring-2 ring-background transition-shadow duration-150"
          >
            <Avatar {...item} size={size} />
          </span>
        </span>
      ))}
      {rest > 0 ? (
        <span
          data-slot="avatar-group-more"
          role="img"
          aria-label={t('pactor.avatarGroup.more', { count: rest })}
          onPointerEnter={(event) => {
            if (event.pointerType === 'mouse') scheduleHideTip();
          }}
          className={cn(
            'relative z-0 -ml-1.5 flex flex-none items-center justify-center overflow-hidden rounded-full border border-border bg-muted font-medium text-muted-foreground ring-2 ring-background tabular-nums',
            OVERFLOW_SIZE_CLASS[size],
          )}
        >
          +
          <span
            key={rest}
            className={cn(
              'inline-block animate-in fade-in-0 duration-150',
              countState.direction >= 0
                ? 'slide-in-from-bottom-[3px]'
                : 'slide-in-from-top-[3px]',
            )}
          >
            {rest}
          </span>
        </span>
      ) : null}
      {tip.name ? (
        <span
          aria-hidden="true"
          data-slot="avatar-group-tooltip"
          data-visible={tip.visible || undefined}
          className="pointer-events-none absolute bottom-[calc(100%+8px)] left-0 z-20 transition-transform duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)]"
          style={{ transform: `translateX(${tip.center}px)` }}
        >
          <span
            key={tip.name}
            className={cn(
              'block max-w-[min(190px,50vw)] -translate-x-1/2 truncate rounded-full bg-foreground px-2 py-1 text-xs leading-5 font-medium text-background whitespace-nowrap shadow-md transition-opacity duration-150',
              tip.visible ? 'opacity-100' : 'opacity-0',
            )}
          >
            {tip.name}
          </span>
        </span>
      ) : null}
    </div>
  );
}
