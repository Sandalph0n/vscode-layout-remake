'use client'

import { useEffect, useRef, useState } from 'react'
import { Grid, Direction } from '@/lib/vscode-layout-remake/grid'
import type { IView } from '@/lib/vscode-layout-remake/grid'
import { SashComponent } from '@/lib/vscode-layout-remake/react/SashComponent'

// ─── Types ────────────────────────────────────────────────────────

interface PaneInfo { label: string; color: string; sub: string }
interface PaneRect extends PaneInfo { width: number; height: number; top: number; left: number }

// ─── Pane data ────────────────────────────────────────────────────

const PANES: PaneInfo[] = [
    { label: 'A — Sidebar',  sub: 'addView(A, 160, B, Left)',  color: '#252526' },
    { label: 'B — Editor',   sub: 'new Grid(B)  ← start',     color: '#1e1e1e' },
    { label: 'C — Outline',  sub: 'addView(C, 160, B, Right)', color: '#252526' },
    { label: 'D — Terminal', sub: 'addView(D, 200, B, Down)',  color: '#1a1a1a' },
]

const EMPTY: PaneRect[] = PANES.map(p => ({ ...p, width: 0, height: 0, top: 0, left: 0 }))

const SASH = { hitArea: 8, visualSize: 1, hoverVisualSize: 3, color: '#3c3c3c', hoverColor: '#0078d4' }
const FONT = '"Consolas", "Courier New", monospace'

// ─── Page ─────────────────────────────────────────────────────────

export default function GridDemoPage() {
    const containerRef = useRef<HTMLDivElement>(null)
    const [rects, setRects] = useState<PaneRect[]>(EMPTY)
    const [grid, setGrid]   = useState<Grid | null>(null)

    useEffect(() => {
        const container = containerRef.current
        if (!container) return

        // Each view's layout callback writes directly into state via functional update.
        // React 18 auto-batches all 4 updates from a single layout() call → 1 re-render.
        const views: IView[] = PANES.map((p, i) => ({
            minimumWidth:  60,
            maximumWidth:  Number.POSITIVE_INFINITY,
            minimumHeight: 30,
            maximumHeight: Number.POSITIVE_INFINITY,
            onDidChange: () => () => {},
            layout(w: number, h: number, t: number, l: number) {
                setRects(prev => {
                    const next = prev.slice()
                    next[i] = { ...p, width: w, height: h, top: t, left: l }
                    return next
                })
            },
        }))

        // ── Direction-based construction ──────────────────────────
        //
        //   new Grid(B)                      →  [B]
        //   addView(A, 160, B, Left)         →  [A | B]
        //   addView(C, 160, B, Right)        →  [A | B | C]
        //   addView(D, 200, B, Down)         →  [A | VERTICAL[B, D] | C]
        //
        //   ┌──────┬────────┬────────┐
        //   │      │   B    │        │
        //   │  A   │ Editor │   C    │
        //   │      ├────────┤Outline │
        //   │      │   D    │        │
        //   └──────┴────────┴────────┘
        //
        const g = new Grid(views[1])
        g.addView(views[0], 160, views[1], Direction.Left)
        g.addView(views[2], 160, views[1], Direction.Right)
        g.addView(views[3], 200, views[1], Direction.Down)

        g.layout(container.offsetWidth, container.offsetHeight)
        setGrid(g)

        const ro = new ResizeObserver(() => g.layout(container.offsetWidth, container.offsetHeight))
        ro.observe(container)

        return () => { ro.disconnect(); g.dispose(); setGrid(null) }
    }, [])

    // ── Sash positions ────────────────────────────────────────────
    //
    // Tree after construction:
    //   root (HORIZONTAL):  [ A(0) | VERTICAL-branch(1) | C(2) ]
    //   branch[1] (VERTICAL): [ B(1,0) | D(1,1) ]
    //
    // Root sashes  → isVertical=false (vertical dividers)
    //   sash 0: right edge of A   → rects[0].left + rects[0].width
    //   sash 1: left edge of C    → rects[2].left
    //
    // Inner sash   → isVertical=true (horizontal divider between B and D)
    //   position: bottom edge of B → rects[1].top + rects[1].height
    //
    const gv = grid?.gridview

    return (
        <div style={{ display: 'flex', flexDirection: 'column', height: '100vh', background: '#141414', color: 'white', fontFamily: FONT }}>

            <div style={{ padding: '10px 20px', borderBottom: '1px solid #3c3c3c', flexShrink: 0, display: 'flex', alignItems: 'baseline', gap: 16 }}>
                <span style={{ fontSize: 13, fontWeight: 600 }}>Grid Demo</span>
                <span style={{ fontSize: 12, color: '#858585' }}>Direction-based API · drag any sash to resize</span>
            </div>

            <div ref={containerRef} style={{ position: 'relative', flex: 1, overflow: 'hidden' }}>

                {/* Panes */}
                {rects.map((r, i) => (
                    <div key={i} style={{
                        position: 'absolute',
                        left: r.left, top: r.top, width: r.width, height: r.height,
                        background: r.color, border: '1px solid #2d2d2d',
                        boxSizing: 'border-box',
                        display: 'flex', flexDirection: 'column',
                        alignItems: 'center', justifyContent: 'center', gap: 6,
                        overflow: 'hidden',
                    }}>
                        <span style={{ fontSize: 13, color: '#cccccc', fontWeight: 600 }}>{r.label}</span>
                        <span style={{ fontSize: 11, color: '#569cd6' }}>{r.sub}</span>
                    </div>
                ))}

                {/* Root horizontal sashes (A|branch and branch|C) */}
                {gv && [0, 1].map(i => {
                    if (!gv.isBranchSashEnabled([], i)) return null
                    const pos = i === 0
                        ? rects[0].left + rects[0].width
                        : rects[2].left
                    return (
                        <SashComponent
                            key={`root-${i}`}
                            position={pos}
                            isVertical={false}
                            config={SASH}
                            onDragStart={p => gv.startBranchSashDrag([], i, p)}
                            onDragMove={p  => gv.moveBranchSashDrag([], p)}
                            onDragEnd={() => gv.endBranchSashDrag([])}
                        />
                    )
                })}

                {/* Inner sash between B (editor) and D (terminal) */}
                {gv && gv.isBranchSashEnabled([1], 0) && (
                    <SashComponent
                        position={rects[1].top + rects[1].height}
                        isVertical={true}
                        config={SASH}
                        onDragStart={p => gv.startBranchSashDrag([1], 0, p)}
                        onDragMove={p  => gv.moveBranchSashDrag([1], p)}
                        onDragEnd={() => gv.endBranchSashDrag([1])}
                    />
                )}
            </div>
        </div>
    )
}
