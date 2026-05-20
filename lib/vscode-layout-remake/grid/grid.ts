import { GridView } from './gridview'
import { Orientation } from '../splitview'
import type { IView, IViewSize, IGridViewOptions } from './type'

// ─── Direction ────────────────────────────────────────────────────

export enum Direction { Up, Down, Left, Right }

function directionOrientation(dir: Direction): Orientation {
    return dir === Direction.Up || dir === Direction.Down
        ? Orientation.VERTICAL
        : Orientation.HORIZONTAL
}

function isAfterDirection(dir: Direction): boolean {
    return dir === Direction.Right || dir === Direction.Down
}

// ─── Grid ─────────────────────────────────────────────────────────

/**
 * High-level layout engine. Wraps GridView with a direction-based API
 * so callers never need to manage numeric location paths.
 *
 * Usage:
 * ```ts
 * const grid = new Grid(editorView)
 * grid.addView(sidebarView, 240, editorView, Direction.Left)
 * grid.addView(terminalView, 200, editorView, Direction.Down)
 * grid.layout(width, height)
 * ```
 */
export class Grid<T extends IView = IView> {
    readonly gridview: GridView

    /**
     * Create a grid pre-seeded with the first view.
     * Alternatively, pass a pre-built GridView (internal use / deserialization).
     */
    constructor(viewOrGv: T | GridView, options?: IGridViewOptions) {
        if (viewOrGv instanceof GridView) {
            this.gridview = viewOrGv
        } else {
            this.gridview = new GridView(options)
            this.gridview.addView(viewOrGv, 0, [0])
        }
    }

    get width(): number { return this.gridview.width }
    get height(): number { return this.gridview.height }

    layout(width: number, height: number): void {
        this.gridview.layout(width, height)
    }

    /**
     * Add `view` adjacent to `referenceView` in the given direction.
     *
     * - Left / Right: horizontal split (side by side)
     * - Up / Down:    vertical split (stacked)
     *
     * If the reference view is already in a split that matches the direction,
     * the new view becomes a sibling. Otherwise the reference is wrapped in a
     * new inner split automatically.
     */
    addView(view: T, size: number, referenceView: T, direction: Direction): void {
        const refLoc = this.gridview.getViewLocation(referenceView)
        const refIndex = refLoc[refLoc.length - 1]
        const parentPath = refLoc.slice(0, -1)
        const parentOrientation = this.gridview.getParentOrientation(refLoc)
        const targetOrientation = directionOrientation(direction)

        if (parentOrientation === targetOrientation) {
            // Same axis — insert as sibling
            const insertIndex = refIndex + (isAfterDirection(direction) ? 1 : 0)
            this.gridview.addView(view, size, [...parentPath, insertIndex])
        } else {
            // Orthogonal — wrap reference in a new inner split
            const insertIndex: 0 | 1 = isAfterDirection(direction) ? 1 : 0
            this.gridview.splitView(refLoc, targetOrientation, view, size, insertIndex)
        }
    }

    removeView(view: T): T {
        const loc = this.gridview.getViewLocation(view)
        return this.gridview.removeView(loc) as T
    }

    resizeView(view: T, size: IViewSize): void {
        const loc = this.gridview.getViewLocation(view)
        this.gridview.resizeView(loc, size)
    }

    getViewSize(view: T): IViewSize {
        const loc = this.gridview.getViewLocation(view)
        return this.gridview.getViewSize(loc)
    }

    setViewVisible(view: T, visible: boolean): void {
        const loc = this.gridview.getViewLocation(view)
        this.gridview.setViewVisible(loc, visible)
    }

    dispose(): void {
        this.gridview.dispose()
    }
}
