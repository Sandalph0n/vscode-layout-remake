'use client'

import { useEffect, useImperativeHandle, useRef, useState } from 'react'
import type { Ref } from 'react'
import { SerializableGrid, Direction } from '../../grid'
import type { IView, ISerializedGrid } from '../../grid'
import { SashComponent } from '../SashComponent'
import type { SashConfig } from '../SashComponent'
import {
    ACTIVITY_BAR_CONFIG,
    SIDEBAR_CONFIG,
    EDITOR_CONFIG,
    PANEL_CONFIG,
    SECONDARY_SIDEBAR_CONFIG,
    STATUS_BAR_CONFIG,
} from '../../parts'
import type { IPartConfig } from '../../parts'

// ─── Types ────────────────────────────────────────────────────────

export interface WorkbenchHandle {
    toggleSidebar(): void
    togglePanel(): void
    toggleSecondarySidebar(): void
    serialize(): ISerializedGrid
}

interface PartRect { width: number; height: number; top: number; left: number }
const ZERO: PartRect = { width: 0, height: 0, top: 0, left: 0 }

interface Rects {
    activitybar: PartRect
    sidebar:     PartRect
    editor:      PartRect
    panel:       PartRect
    secondary:   PartRect
}

interface Props {
    ref?: Ref<WorkbenchHandle>
    activityBar:      React.ReactNode
    sidebar:          React.ReactNode
    editor:           React.ReactNode
    panel:            React.ReactNode
    secondarySidebar?: React.ReactNode
    statusBar?:        React.ReactNode
    sashConfig?:       SashConfig
    initialLayout?:    ISerializedGrid
    // initial sizes (ignored when initialLayout is provided)
    defaultSidebarWidth?:          number
    defaultPanelHeight?:           number
    defaultSecondarySidebarWidth?: number
    // initial visibility (ignored when initialLayout is provided)
    defaultSecondarySidebarVisible?: boolean
}

// ─── WorkbenchComponent ───────────────────────────────────────────
//
// Layout tree (HORIZONTAL root):
//   [0] activitybar  48px fixed
//   [1] sidebar      variable
//   [2] VERTICAL:
//         [2,0] editor   flex
//         [2,1] panel    variable
//   [3] secondarySidebar  variable (hidden by default)
//
// Construction order (important — determines tree shape):
//   new Grid(ab) → addRight(sb) → addRight(ed) → addRight(sc) → addDown(pn, ref=ed)
//   The addDown(pn, ed) wraps ed in a new VERTICAL branch at index 2.

export function WorkbenchComponent({
    ref,
    activityBar, sidebar, editor, panel, secondarySidebar, statusBar,
    sashConfig,
    initialLayout,
    defaultSidebarWidth          = SIDEBAR_CONFIG.defaultWidth,
    defaultPanelHeight           = PANEL_CONFIG.defaultHeight,
    defaultSecondarySidebarWidth = SECONDARY_SIDEBAR_CONFIG.defaultWidth,
    defaultSecondarySidebarVisible = SECONDARY_SIDEBAR_CONFIG.defaultVisible,
}: Props) {
    const containerRef = useRef<HTMLDivElement>(null)

    // gridRef / viewsRef: used only in event handlers and imperative handle, never in render
    const gridRef  = useRef<SerializableGrid | null>(null)
    const viewsRef = useRef<{ sb: IView; pn: IView; sc: IView } | null>(null)
    const visRef   = useRef({ sidebar: true, panel: true, secondary: defaultSecondarySidebarVisible })

    // grid in state: allows sash JSX callbacks to capture it without touching a ref during render
    const [grid, setGrid] = useState<SerializableGrid | null>(null)
    const [rects, setRects] = useState<Rects>({
        activitybar: ZERO, sidebar: ZERO, editor: ZERO, panel: ZERO, secondary: ZERO,
    })

    // Capture initialization props in a ref so the effect can use them without being
    // re-run when they change (they are treated as mount-time constants, like defaultValue).
    const initRef = useRef({ defaultSidebarWidth, defaultPanelHeight, defaultSecondarySidebarWidth, defaultSecondarySidebarVisible, initialLayout })

    // ── Setup ─────────────────────────────────────────────────────

    useEffect(() => {
        const container = containerRef.current
        if (!container) return

        const init = initRef.current

        function makeView(cfg: IPartConfig, key: keyof Rects, snap = false): IView {
            return {
                minimumWidth:  cfg.minimumWidth,
                maximumWidth:  cfg.maximumWidth,
                minimumHeight: cfg.minimumHeight,
                maximumHeight: cfg.maximumHeight,
                snap,
                onDidChange: () => () => {},
                layout(w, h, t, l) {
                    setRects(prev => ({ ...prev, [key]: { width: w, height: h, top: t, left: l } }))
                },
            }
        }

        const abView = makeView(ACTIVITY_BAR_CONFIG,       'activitybar')
        const sbView = makeView(SIDEBAR_CONFIG,            'sidebar',   true)
        const edView = makeView(EDITOR_CONFIG,             'editor')
        const scView = makeView(SECONDARY_SIDEBAR_CONFIG,  'secondary', true)
        const pnView = makeView(PANEL_CONFIG,              'panel',     true)

        viewsRef.current = { sb: sbView, pn: pnView, sc: scView }

        // Leaf order (depth-first): abView[0], sbView[1], edView[2], pnView[3], scView[4]
        const views = [abView, sbView, edView, pnView, scView]

        let g: SerializableGrid
        if (init.initialLayout) {
            g = SerializableGrid.deserialize(init.initialLayout, (_, i) => views[i])
            visRef.current = {
                sidebar:   g.gridview.isViewVisible(g.gridview.getViewLocation(sbView)),
                panel:     g.gridview.isViewVisible(g.gridview.getViewLocation(pnView)),
                secondary: g.gridview.isViewVisible(g.gridview.getViewLocation(scView)),
            }
        } else {
            g = new SerializableGrid(abView)
            g.addView(sbView, init.defaultSidebarWidth,           abView, Direction.Right)
            g.addView(edView, 0,                                  sbView, Direction.Right)
            g.addView(scView, init.defaultSecondarySidebarWidth,  edView, Direction.Right)
            g.addView(pnView, init.defaultPanelHeight,            edView, Direction.Down)
        }

        g.layout(container.offsetWidth, container.offsetHeight)

        if (!init.initialLayout) {
            // Correct proportional redistribution only on fresh construction
            g.resizeView(sbView, { width: init.defaultSidebarWidth })
            g.resizeView(pnView, { height: init.defaultPanelHeight })
            if (!init.defaultSecondarySidebarVisible) {
                g.setViewVisible(scView, false)
            }
        }

        gridRef.current = g
        setGrid(g)

        const ro = new ResizeObserver(() => g.layout(container.offsetWidth, container.offsetHeight))
        ro.observe(container)

        return () => { ro.disconnect(); g.dispose(); gridRef.current = null; setGrid(null) }
    }, [])

    // ── Imperative handle ─────────────────────────────────────────

    useImperativeHandle(ref, () => ({
        toggleSidebar() {
            const g = gridRef.current; const v = viewsRef.current
            if (!g || !v) return
            const next = !visRef.current.sidebar
            visRef.current.sidebar = next
            g.setViewVisible(v.sb, next)
        },
        togglePanel() {
            const g = gridRef.current; const v = viewsRef.current
            if (!g || !v) return
            const next = !visRef.current.panel
            visRef.current.panel = next
            g.setViewVisible(v.pn, next)
        },
        toggleSecondarySidebar() {
            const g = gridRef.current; const v = viewsRef.current
            if (!g || !v) return
            const next = !visRef.current.secondary
            visRef.current.secondary = next
            g.setViewVisible(v.sc, next)
        },
        serialize() {
            return gridRef.current!.serialize()
        },
    }))

    // ── Sash helpers ──────────────────────────────────────────────

    const gv   = grid?.gridview
    const sash = sashConfig ?? {}

    // Root sash 0 (activitybar | sidebar) is always disabled — activitybar is fixed 48px.
    // Root sash 1: sidebar | center-branch
    // Root sash 2: center-branch | secondarySidebar
    // Inner sash [2]→0: editor | panel

    const sb1pos = rects.sidebar.left  + rects.sidebar.width
    const sc2pos = rects.secondary.left
    const pnPos  = rects.editor.top    + rects.editor.height

    // ── Render ────────────────────────────────────────────────────

    return (
        <div style={{ display: 'flex', flexDirection: 'column', width: '100%', height: '100%' }}>

            {/* Main grid area */}
            <div ref={containerRef} style={{ position: 'relative', flex: 1, overflow: 'hidden' }}>

                {/* ActivityBar */}
                <div style={{
                    position: 'absolute',
                    left: rects.activitybar.left, top: rects.activitybar.top,
                    width: rects.activitybar.width, height: rects.activitybar.height,
                    overflow: 'hidden',
                }}>
                    {activityBar}
                </div>

                {/* Sidebar */}
                {rects.sidebar.width > 0 && (
                    <div style={{
                        position: 'absolute',
                        left: rects.sidebar.left, top: rects.sidebar.top,
                        width: rects.sidebar.width, height: rects.sidebar.height,
                        overflow: 'hidden',
                    }}>
                        {sidebar}
                    </div>
                )}

                {/* Editor */}
                <div style={{
                    position: 'absolute',
                    left: rects.editor.left, top: rects.editor.top,
                    width: rects.editor.width, height: rects.editor.height,
                    overflow: 'hidden',
                }}>
                    {editor}
                </div>

                {/* Panel */}
                {rects.panel.height > 0 && (
                    <div style={{
                        position: 'absolute',
                        left: rects.panel.left, top: rects.panel.top,
                        width: rects.panel.width, height: rects.panel.height,
                        overflow: 'hidden',
                    }}>
                        {panel}
                    </div>
                )}

                {/* Secondary Sidebar */}
                {rects.secondary.width > 0 && (
                    <div style={{
                        position: 'absolute',
                        left: rects.secondary.left, top: rects.secondary.top,
                        width: rects.secondary.width, height: rects.secondary.height,
                        overflow: 'hidden',
                    }}>
                        {secondarySidebar}
                    </div>
                )}

                {/* Root sash 1: sidebar | center */}
                {gv && gv.isBranchSashEnabled([], 1) && (
                    <SashComponent
                        position={sb1pos} isVertical={false} config={sash}
                        onDragStart={p => gv.startBranchSashDrag([], 1, p)}
                        onDragMove={p  => gv.moveBranchSashDrag([], p)}
                        onDragEnd={() => gv.endBranchSashDrag([])}
                    />
                )}

                {/* Root sash 2: center | secondarySidebar */}
                {gv && gv.isBranchSashEnabled([], 2) && (
                    <SashComponent
                        position={sc2pos} isVertical={false} config={sash}
                        onDragStart={p => gv.startBranchSashDrag([], 2, p)}
                        onDragMove={p  => gv.moveBranchSashDrag([], p)}
                        onDragEnd={() => gv.endBranchSashDrag([])}
                    />
                )}

                {/* Inner sash: editor | panel — limited to center column width */}
                {gv && gv.isBranchSashEnabled([2], 0) && (
                    <SashComponent
                        position={pnPos} isVertical={true} config={sash}
                        startInset={rects.editor.left}
                        endInset={rects.secondary.width}
                        onDragStart={p => gv.startBranchSashDrag([2], 0, p)}
                        onDragMove={p  => gv.moveBranchSashDrag([2], p)}
                        onDragEnd={() => gv.endBranchSashDrag([2])}
                    />
                )}
            </div>

            {/* StatusBar — outside the grid, always at the bottom */}
            {statusBar && (
                <div style={{ height: STATUS_BAR_CONFIG.defaultHeight, flexShrink: 0 }}>
                    {statusBar}
                </div>
            )}
        </div>
    )
}
