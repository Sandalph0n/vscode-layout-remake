'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { SplitView, Orientation, LayoutPriority } from '../../splitview'
import type { IView } from '../../splitview'
import { SashComponent } from '../SashComponent'
import type { SashConfig } from '../SashComponent'

// ─── Public types ─────────────────────────────────────────────────

export interface ViewConfig {
    minimumSize?: number
    maximumSize?: number
    priority?: LayoutPriority
    proportionalLayout?: boolean
    snap?: boolean
    initialSize: number
    children: React.ReactNode
}

interface PaneState {
    size: number
    offset: number
}

// ─── SplitViewComponent ───────────────────────────────────────────

export function SplitViewComponent({
    views: viewConfigs,
    orientation = Orientation.HORIZONTAL,
    sashConfig,
    className,
    style,
}: {
    views: ViewConfig[]
    orientation?: Orientation
    sashConfig?: SashConfig
    className?: string
    style?: React.CSSProperties
}) {
    const containerRef = useRef<HTMLDivElement>(null)

    const pendingRef = useRef<PaneState[]>(viewConfigs.map(() => ({ size: 0, offset: 0 })))
    const [panes, setPanes] = useState<PaneState[]>(() => viewConfigs.map(() => ({ size: 0, offset: 0 })))
    const [sv, setSv] = useState<SplitView | null>(null)

    const flushPanes = useCallback(() => {
        setPanes([...pendingRef.current])
    }, [])

    useEffect(() => {
        const container = containerRef.current
        if (!container) return

        const isVertical = orientation === Orientation.VERTICAL
        const engine = new SplitView({ orientation })

        viewConfigs.forEach((config, idx) => {
            const view: IView = {
                minimumSize: config.minimumSize ?? 0,
                maximumSize: config.maximumSize ?? Number.POSITIVE_INFINITY,
                priority: config.priority,
                proportionalLayout: config.proportionalLayout,
                snap: config.snap,
                onDidChange: () => () => {},
                layout(size, offset) {
                    pendingRef.current[idx] = { size, offset }
                },
            }
            engine.addView(view, config.initialSize)
        })

        const doLayout = () => {
            const totalSize = isVertical ? container.offsetHeight : container.offsetWidth
            engine.layout(totalSize)
            flushPanes()
        }

        doLayout()
        setSv(engine)

        const ro = new ResizeObserver(doLayout)
        ro.observe(container)

        return () => {
            ro.disconnect()
            engine.dispose()
            setSv(null)
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])

    const isVertical = orientation === Orientation.VERTICAL

    return (
        <div
            ref={containerRef}
            className={className}
            style={{ position: 'relative', overflow: 'hidden', width: '100%', height: '100%', ...style }}
        >
            {viewConfigs.map((config, i) => (
                <div
                    key={i}
                    style={{
                        position: 'absolute',
                        overflow: 'hidden',
                        ...(isVertical
                            ? { top: panes[i]?.offset, height: panes[i]?.size, left: 0, right: 0 }
                            : { left: panes[i]?.offset, width: panes[i]?.size, top: 0, bottom: 0 }),
                    }}
                >
                    {config.children}
                </div>
            ))}

            {sv && viewConfigs.slice(0, -1).map((_, i) => {
                if (!sv.isSashEnabled(i)) return null
                const position = (panes[i]?.offset ?? 0) + (panes[i]?.size ?? 0)
                return (
                    <SashComponent
                        key={i}
                        position={position}
                        isVertical={isVertical}
                        config={sashConfig}
                        onDragStart={(pos) => sv.startSashDrag(i, pos)}
                        onDragMove={(pos) => { sv.moveSashDrag(pos); flushPanes() }}
                        onDragEnd={() => sv.endSashDrag()}
                    />
                )
            })}
        </div>
    )
}
