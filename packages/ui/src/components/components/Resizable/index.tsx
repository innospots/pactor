import type { DslNode } from '@pactor-app/core';
import { useRenderer } from '@pactor-app/runtime';
import { Fragment, useEffect, useRef, type CSSProperties } from 'react';
import type { GroupImperativeHandle } from 'react-resizable-panels';

import {
  Panel,
  PanelGroup,
  ResizableHandle,
} from '../../../ui/resizable.js';

/** 可拖拽面板；`children` 为 DSL 子树，经 renderChildren 渲染 */
export interface ResizablePanelData {
  children?: DslNode[];
  /** 默认尺寸（百分比，0-100） */
  defaultSize?: number;
  /** 默认尺寸（像素；与 defaultSize 同时提供时优先生效） */
  defaultSizePx?: number;
  /** 最小尺寸（像素） */
  minSizePx?: number;
  /** 最大尺寸（像素） */
  maxSizePx?: number;
}

export interface ResizableProps {
  /** 面板列表（相邻面板间渲染拖拽手柄） */
  panels?: ResizablePanelData[];
  /** 排列方向（缺省 horizontal） */
  direction?: 'horizontal' | 'vertical';
  /**
   * 布局持久化键：声明后拖拽结束把布局写入 localStorage
   * （`pactor-resizable:<saveKey>`），下次挂载恢复上次尺寸；
   * 无保存值时回退 panels 声明的默认尺寸
   */
  saveKey?: string;
  /** 通用：根节点 class（与内置样式合并） */
  className?: string;
  /** 通用：根节点内联样式 */
  style?: CSSProperties;
}

/**
 * Resizable 适配器（shadcn kit）：基于 vendored Resizable
 * （react-resizable-panels）；panels 声明面板，相邻面板间为可拖拽手柄；
 * DSL 的 defaultSize 统一按百分比解释，defaultSizePx/minSizePx/maxSizePx
 * 按像素解释（像素优先级高于百分比）。
 */
export function Resizable({
  panels = [],
  direction = 'horizontal',
  saveKey,
  className,
  style,
}: ResizableProps) {
  const { renderChildren } = useRenderer();
  const storageKey = saveKey ? `pactor-resizable:${saveKey}` : null;
  const groupRef = useRef<GroupImperativeHandle>(null);
  // 挂载后恢复上次布局：defaultLayout  prop 与 Panel defaultSize 并存时不生效
  // （v4 语义），改为注册完成后经命令式 setLayout 应用保存值；首次测量
  // （ResizeObserver / StrictMode 重挂载）可能重置布局，rAF 再补一次
  useEffect(() => {
    if (!storageKey || typeof window === 'undefined') return;
    let saved: Record<string, number> | null = null;
    try {
      const raw = window.localStorage.getItem(storageKey);
      saved = raw ? (JSON.parse(raw) as Record<string, number>) : null;
    } catch {
      // 解析失败按无保存值处理
    }
    if (!saved || typeof saved !== 'object') return;
    const apply = (): void => {
      groupRef.current?.setLayout(saved);
    };
    apply();
    const raf = requestAnimationFrame(apply);
    return () => cancelAnimationFrame(raf);
    // 仅挂载时恢复一次；storageKey 运行期不变
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const handleLayoutChanged = (
    layout: Record<string, number>,
    meta?: { isUserInteraction?: boolean },
  ): void => {
    if (!storageKey || typeof window === 'undefined') return;
    // 只持久化用户交互（拖拽 / 键盘）产生的布局：挂载时的初始布局回火
    // 若写盘会先于恢复逻辑把保存值覆盖为默认值
    if (meta?.isUserInteraction !== true) return;
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(layout));
    } catch {
      // 隐私模式等写入失败时静默降级（布局只在内存中生效）
    }
  };
  return (
    <PanelGroup
      orientation={direction}
      groupRef={groupRef}
      onLayoutChanged={storageKey ? handleLayoutChanged : undefined}
      className={className}
      style={style}
    >
      {panels.map((panel, index) => (
        <Fragment key={index}>
          {index > 0 ? <ResizableHandle withHandle /> : null}
          <Panel
            // 显式 id：布局按面板 id 记录，保证恢复时对应正确
            id={`panel-${index}`}
            defaultSize={
              typeof panel.defaultSizePx === 'number'
                ? `${panel.defaultSizePx}px`
                : typeof panel.defaultSize === 'number'
                  ? `${panel.defaultSize}%`
                  : undefined
            }
            minSize={
              typeof panel.minSizePx === 'number'
                ? `${panel.minSizePx}px`
                : undefined
            }
            maxSize={
              typeof panel.maxSizePx === 'number'
                ? `${panel.maxSizePx}px`
                : undefined
            }
          >
            {renderChildren(panel.children)}
          </Panel>
        </Fragment>
      ))}
    </PanelGroup>
  );
}
