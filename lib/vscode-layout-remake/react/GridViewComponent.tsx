'use client'

import { SplitViewComponent } from './splitview/SplitViewComponent'
import type { ViewConfig } from './splitview/SplitViewComponent'
import { Orientation } from '../splitview'
import type { SashConfig } from './SashComponent'

// ─── Config types ─────────────────────────────────────────────────

/** A leaf pane — holds React content and participates in a SplitView. */
export interface GVLeafConfig {
    initialSize: number
    minimumSize?: number
    maximumSize?: number
    snap?: boolean
    children: React.ReactNode
}

/**
 * A branch node — splits its allocated space along `orientation`.
 * Each entry in `views` is either another branch or a leaf.
 */
export interface GVBranchConfig {
    orientation: Orientation
    initialSize: number
    minimumSize?: number
    views: GVNodeConfig[]
}

export type GVNodeConfig = GVLeafConfig | GVBranchConfig

function isBranch(c: GVNodeConfig): c is GVBranchConfig {
    return 'orientation' in c
}

// ─── GridViewComponent ────────────────────────────────────────────

/**
 * A recursive layout component. Each branch level maps to one SplitView
 * engine under the hood; `sashConfig` is propagated automatically to all
 * levels, so all sashes share the same visual style.
 *
 * Usage:
 * ```tsx
 * <GridViewComponent
 *   orientation={Orientation.HORIZONTAL}
 *   sashConfig={{ hitArea: 8, hoverColor: '#0078d4' }}
 *   views={[
 *     { initialSize: 240, minimumSize: 80, snap: true, children: <Sidebar /> },
 *     {
 *       orientation: Orientation.VERTICAL,
 *       initialSize: 800,
 *       views: [
 *         { initialSize: 500, children: <Editor /> },
 *         { initialSize: 200, snap: true, children: <Terminal /> },
 *       ],
 *     },
 *   ]}
 * />
 * ```
 */
export function GridViewComponent({
    orientation,
    views,
    sashConfig,
    className,
    style,
}: {
    orientation: Orientation
    views: GVNodeConfig[]
    sashConfig?: SashConfig
    className?: string
    style?: React.CSSProperties
}) {
    const viewConfigs: ViewConfig[] = views.map(node =>
        isBranch(node)
            ? {
                initialSize: node.initialSize,
                minimumSize: node.minimumSize,
                children: (
                    <GridViewComponent
                        orientation={node.orientation}
                        views={node.views}
                        sashConfig={sashConfig}
                    />
                ),
            }
            : {
                initialSize: node.initialSize,
                minimumSize: node.minimumSize,
                maximumSize: node.maximumSize,
                snap: node.snap,
                children: node.children,
            }
    )

    return (
        <SplitViewComponent
            orientation={orientation}
            sashConfig={sashConfig}
            views={viewConfigs}
            className={className}
            style={style}
        />
    )
}
