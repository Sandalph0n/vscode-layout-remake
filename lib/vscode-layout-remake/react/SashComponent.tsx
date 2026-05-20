'use client'

import { useState } from 'react'

export interface SashConfig {
    hitArea?: number
    visualSize?: number
    hoverVisualSize?: number
    color?: string
    hoverColor?: string
}

export function SashComponent({
    position,
    isVertical,
    config,
    startInset = 0,
    endInset = 0,
    onDragStart,
    onDragMove,
    onDragEnd,
}: {
    position: number
    isVertical: boolean
    config?: SashConfig
    /** px to inset from the orthogonal start edge (left for horizontal sash, top for vertical) */
    startInset?: number
    /** px to inset from the orthogonal end edge (right for horizontal sash, bottom for vertical) */
    endInset?: number
    onDragStart: (pos: number) => void
    onDragMove: (pos: number) => void
    onDragEnd: () => void
}) {
    const [highlighted, setHighlighted] = useState(false)

    const hitArea        = config?.hitArea        ?? 8
    const visualSize     = config?.visualSize     ?? 1
    const hoverVisualSize = config?.hoverVisualSize ?? visualSize
    const color          = config?.color          ?? '#3c3c3c'
    const hoverColor     = config?.hoverColor     ?? '#0078d4'
    const half = hitArea / 2
    const vs = highlighted ? hoverVisualSize : visualSize

    const coord = (e: React.PointerEvent) => isVertical ? e.clientY : e.clientX

    // isVertical=true  → horizontal sash line (splits rows): startInset/endInset = left/right px
    // isVertical=false → vertical sash line (splits cols):   startInset/endInset = top/bottom px
    const hitStyle: React.CSSProperties = isVertical
        ? { left: startInset, right: endInset, top: position - half, height: hitArea, cursor: 'row-resize' }
        : { top: startInset, bottom: endInset, left: position - half, width: hitArea, cursor: 'col-resize' }

    const lineStyle: React.CSSProperties = isVertical
        ? { left: 0, right: 0, top: half - vs / 2, height: vs }
        : { top: 0, bottom: 0, left: half - vs / 2, width: vs }

    return (
        <div
            style={{ position: 'absolute', zIndex: 10, userSelect: 'none', ...hitStyle }}
            onPointerEnter={() => setHighlighted(true)}
            onPointerLeave={() => setHighlighted(false)}
            onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId)
                setHighlighted(true)
                onDragStart(coord(e))
            }}
            onPointerMove={(e) => {
                if ((e.buttons & 1) === 0) return
                onDragMove(coord(e))
            }}
            onPointerUp={() => {
                setHighlighted(false)
                onDragEnd()
            }}
        >
            <div style={{
                position: 'absolute',
                background: highlighted ? hoverColor : color,
                transition: 'background 80ms',
                ...lineStyle,
            }} />
        </div>
    )
}
