// lib/workbench-layout/types.ts
export type Direction = "row" | "col";

/**
 * A stable id for each node (useful for persistence/debugging).
 * You can generate with crypto.randomUUID() in browser/electron,
 * or any simple id generator you like.
 */
export type NodeId = string;


export type selfMinSize = Partial<Record<Direction,number>>
    

/**
 * A leaf is a render target (a view). The view itself is resolved
 * by your UI layer via a registry: viewId -> React component.
 */
export interface LeafNode {
    type: "leaf";
    id: NodeId;

    /**
     * What this leaf represents (e.g. "sidebar.explorer", "main.canvas", "panel.terminal").
     * Keep it stable for persistence.
     */
    viewId: string;

    /**
     * Optional metadata (e.g. active tab, view params, title).
     * Engine treats it as opaque.
     */
    state?: Record<string, unknown>;

    /**
     * Optional: self min pixel for each direction
     */
    selfMinPx?: selfMinSize,

    /**
     * Optional: whether the sash can be resize
     */
    locked?: boolean
}

/**
 * A split node divides space into N children either horizontally (row)
 * or vertically (col). `sizes` are weights, not pixels.
 */
export interface SplitNode {
    type: "split";
    id: NodeId;
    dir: Direction;
    children: LayoutNode[];
    /**
     * Weight per child. Must match children.length.
     * Common convention: sums to 1 (normalized) OR sums to 100.
     * We'll normalize in utils anyway.
     */
    sizes: number[];
    locked?: boolean; // if true, disallow resizing in this split
    /**
     * Visible: Control whether the child is rendered in the split
     */
    visible: boolean[];
    /**
     * Min sizes per child (px). Must match children.length.
     */
    minSizesPxAlongDir: number[];    

    /**
     * Min sizes per child (px). Must match children.length.
     */
    maxSizesPxAlongDir: number[];

    /**
     * collapsible flag for each children.
     */
    collapsible: boolean[];


    /**
     * Optional: self min pixel for each direction
     */
    selfMinPx?: selfMinSize
    /**
     * Optional: Which child is collapsed flag. Collapsed to collapsedSizesPxAlongDir
     */
    collapsed: boolean[]      
    /**
     * Optional: size(px) when collapsed collapse
     */
    collapsedSizesPxAlongDir: number[];
    /**
     * Optional: size (weight) before collapse
     */
    restoreSizes: number[]   
    /**
     * Optional: per-child list of receiver indices that should take the freed space when that child is collapsed.
     * collapseReceivers[i] is an array of child indices to distribute the collapsed size into.
     */
    collapseReceivers?: number[][]
}

export type LayoutNode = SplitNode | LeafNode;

/**
 * Path to a node: indexes from root to target.
 * Example: [1, 0] = root.children[1].children[0]
 */
export type NodePath = number[];

/**
 * Used by UI when the user drags a sash between child i and i+1 inside a split node.
 */

export interface ResizeRequest {
    splitPath: NodePath; // path to the split node
    sashIndex: number; // between children[sashIndex] and children[sashIndex + 1]
    deltaPx: number; // + means right/down depending on dir, - means left/up
    containerPx: number; // width or height of the split container in px
}

/**
 * Axis of a sash. "row" means horizontal split (vertical sash),
 * "col" means vertical split (horizontal sash).
 */
// export type SashAxis = "row" | "col";

/**
 * Visual/interaction state of a sash.
 */
export type SashState = "idle" | "hover" | "drag";

/**
 * Configuration for how a sash should look and behave.
 * This belongs to the UI layer, not the layout math engine.
 */
export interface WorkbenchSashStyle {
    /** Thickness of the visible sash line in pixels (usually 1). */
    thicknessPx?: number;

    /** Total interactive hit area size in pixels (for easier hover/drag). */
    hitAreaPx?: number;

    /** Thickness of the sash line when highlighted (hover/drag). */
    highlightedThicknessPx?: number;

    /** Optional hit area size when highlighted. If omitted, hitAreaPx is reused. */
    // highlightedHitAreaPx?: number;

    /** Base className for the sash container element. */
    className?: string;

    /** Additional className applied when sash is highlighted (hover/drag). */
    highlightedClassName?: string;

    /** ClassName for the visible sash line in idle state. */
    lineClassName?: string;

    /** ClassName for the visible sash line when highlighted. */
    highlightedLineClassName?: string;

    /** Optional cursor overrides per axis. */
    cursor?: Partial<Record<Direction, React.CSSProperties["cursor"]>>;
}

/**
 * High-level appearance configuration for a Workbench instance.
 * Allows library consumers to customize styling without modifying engine code.
 */
export interface WorkbenchAppearance {
    /** ClassName for the root workbench container. */
    rootClassName?: string;

    /** ClassName applied to split container elements. */
    splitContainerClassName?: string;

    /** ClassName applied to each pane wrapper. */
    paneClassName?: string;

    /** Sash styling configuration. */
    sash?: WorkbenchSashStyle;
}
