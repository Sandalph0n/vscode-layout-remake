'use client'

import { useEffect, useRef, useState } from 'react'
import { SplitView, Orientation, LayoutPriority } from '../../splitview'
import type { IView } from '../../splitview'
import { SashComponent } from '../SashComponent'
import type { SashConfig } from '../SashComponent'
import type { IPaneConfig } from '../../pane/type'

// ─── Constants ────────────────────────────────────────────────────

const HEADER_H = 22

// ─── Types ────────────────────────────────────────────────────────

interface PaneRect { size: number; offset: number }

interface Props {
    panes: IPaneConfig[]
    sashConfig?: SashConfig
}

// ─── PaneCompositeComponent ───────────────────────────────────────

export function PaneCompositeComponent({ panes, sashConfig }: Props) {
    const containerRef = useRef<HTMLDivElement>(null)
    // panesRef: stable reference used only during effect init, never re-read in render
    const panesRef     = useRef(panes)
    // collapseRef: read by IView getters (sync, no re-render needed for logic path)
    const collapseRef  = useRef<boolean[]>(panes.map(p => p.defaultCollapsed ?? false))
    // lastSizeRef: body size remembered before collapse, restored on expand
    const lastSizeRef  = useRef<number[]>(panes.map(p => p.defaultSize ?? 150))

    // sv in state (not ref) so JSX callbacks can capture it without React compiler errors
    const [sv, setSv]           = useState<SplitView | null>(null)
    const [collapsed, setCollapsed] = useState(() => panes.map(p => p.defaultCollapsed ?? false))
    const [rects, setRects]         = useState<PaneRect[]>(panes.map(() => ({ size: 0, offset: 0 })))

    useEffect(() => {
        const container = containerRef.current
        if (!container) return

        const cfg   = panesRef.current
        const newSv = new SplitView({ orientation: Orientation.VERTICAL, proportionalLayout: true })

        cfg.forEach((p, i) => {
            const minBody = p.minimumBodySize ?? 60
            const maxBody = p.maximumBodySize ?? Number.POSITIVE_INFINITY
            const isCol   = () => collapseRef.current[i]

            const view: IView = {
                get minimumSize() { return isCol() ? HEADER_H : HEADER_H + minBody },
                get maximumSize() { return isCol() ? HEADER_H : HEADER_H + maxBody },
                priority: LayoutPriority.Normal,
                proportionalLayout: true,
                snap: false,
                onDidChange: () => () => {},
                layout(size: number, offset: number) {
                    setRects(prev => {
                        const next = [...prev]
                        next[i] = { size, offset }
                        return next
                    })
                },
            }

            newSv.addView(view, isCol() ? HEADER_H : HEADER_H + (p.defaultSize ?? 150), i)
        })

        newSv.layout(container.offsetHeight)
        setSv(newSv)

        const ro = new ResizeObserver(() => newSv.layout(container.offsetHeight))
        ro.observe(container)

        return () => { ro.disconnect(); newSv.dispose(); setSv(null) }
    }, [])

    // ── Collapse toggle ───────────────────────────────────────────

    function toggleCollapse(i: number) {
        if (!sv) return
        const willCollapse = !collapseRef.current[i]

        if (willCollapse) {
            lastSizeRef.current[i] = Math.max(
                sv.getViewSize(i) - HEADER_H,
                panesRef.current[i].minimumBodySize ?? 60,
            )
        }

        collapseRef.current[i] = willCollapse
        setCollapsed(prev => { const n = [...prev]; n[i] = willCollapse; return n })

        const targetSize = willCollapse ? HEADER_H : HEADER_H + lastSizeRef.current[i]
        sv.resizeView(i, targetSize)
    }

    // ── Derived render state ──────────────────────────────────────

    // A sash is enabled only when BOTH adjacent panes are expanded (collapsed panes
    // have min === max === HEADER_H, so the sash has no movement range).
    const sashEnabled = panes.slice(0, -1).map((_, i) => !collapsed[i] && !collapsed[i + 1])
    const sash = sashConfig ?? {}

    // ── Render ────────────────────────────────────────────────────

    return (
        <div ref={containerRef} style={{ position: 'relative', width: '100%', height: '100%', overflow: 'hidden', background: '#1e1e1e' }}>

            {/* Panes */}
            {rects.map((rect, i) => (
                <div key={i} style={{
                    position: 'absolute', left: 0, right: 0,
                    top: rect.offset, height: rect.size,
                    overflow: 'hidden',
                }}>
                    {/* Header */}
                    <div
                        onClick={() => toggleCollapse(i)}
                        style={{
                            height: HEADER_H,
                            display: 'flex', alignItems: 'center', gap: 4,
                            padding: '0 8px',
                            cursor: 'pointer', userSelect: 'none',
                            background: '#252526',
                            fontSize: 11, fontWeight: 700,
                            letterSpacing: '0.06em', color: '#bbbbbb',
                            textTransform: 'uppercase',
                        }}
                    >
                        <span style={{
                            display: 'inline-block', fontSize: 8,
                            transform: collapsed[i] ? 'rotate(-90deg)' : 'rotate(0deg)',
                            transition: 'transform 0.1s',
                        }}>▾</span>
                        {panes[i].title}
                    </div>

                    {/* Body */}
                    {!collapsed[i] && (
                        <div style={{ height: rect.size - HEADER_H, overflow: 'auto', background: '#1e1e1e' }}>
                            {panes[i].children}
                        </div>
                    )}
                </div>
            ))}

            {/* Sashes between adjacent expanded panes */}
            {sv && sashEnabled.map((enabled, i) => {
                if (!enabled) return null
                return (
                    <SashComponent
                        key={i}
                        position={rects[i].offset + rects[i].size}
                        isVertical={true}
                        config={sash}
                        onDragStart={p => sv.startSashDrag(i, p)}
                        onDragMove={p  => sv.moveSashDrag(p)}
                        onDragEnd={() => sv.endSashDrag()}
                    />
                )
            })}
        </div>
    )
}
