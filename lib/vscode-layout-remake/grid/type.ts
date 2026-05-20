import { Orientation } from '../splitview'

// ─── 2-D view interface ───────────────────────────────────────────

export interface IView {
    readonly element?: HTMLElement
    readonly minimumWidth: number
    readonly maximumWidth: number
    readonly minimumHeight: number
    readonly maximumHeight: number
    readonly snap?: boolean
    readonly onDidChange: (listener: (size: IViewSize | undefined) => void) => () => void
    layout(width: number, height: number, top: number, left: number): void
    setVisible?(visible: boolean): void
}

export interface IViewSize {
    width?: number
    height?: number
}

// ─── Tree types ───────────────────────────────────────────────────

/** A path through the node tree. Each number is the child index at that level. */
export type GridLocation = number[]

export interface ISerializedLeafNode {
    type: 'leaf'
    size: number
    visible?: boolean
    cachedVisibleSize?: number
}

export interface ISerializedBranchNode {
    type: 'branch'
    size: number
    data: ISerializedNode[]
    orientation: Orientation
}

export type ISerializedNode = ISerializedLeafNode | ISerializedBranchNode

// ─── GridView options ─────────────────────────────────────────────

export interface IGridViewOptions {
    readonly proportionalLayout?: boolean
}

export interface IGridViewDescriptor {
    readonly size: number
    readonly root: ISerializedBranchNode
    readonly views: IView[]
}
