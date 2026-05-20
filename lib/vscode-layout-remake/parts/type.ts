import type React from 'react'

// ─── Part IDs ─────────────────────────────────────────────────────

export type PartId =
    | 'activitybar'
    | 'sidebar'
    | 'editor'
    | 'panel'
    | 'secondarySidebar'
    | 'statusbar'

// ─── IPartConfig ──────────────────────────────────────────────────

/**
 * Static constraints for a workbench region.
 * Used by the Workbench to configure the Grid's IView for each Part.
 */
export interface IPartConfig {
    readonly id: PartId

    readonly minimumWidth: number
    readonly maximumWidth: number
    readonly minimumHeight: number
    readonly maximumHeight: number

    /** Starting size along the axis this Part is placed on. */
    readonly defaultWidth: number
    readonly defaultHeight: number

    /**
     * Whether this Part participates in proportional resize when the
     * window size changes. False = holds its size as long as possible.
     */
    readonly proportionalLayout: boolean

    /** Whether the Part is visible on first render. */
    readonly defaultVisible: boolean
}

// ─── IPart ────────────────────────────────────────────────────────

/**
 * A live Part = static config + React content + runtime visibility.
 * The Workbench takes an array of these to build the full layout.
 */
export interface IPart extends IPartConfig {
    children: React.ReactNode
    visible: boolean
}
