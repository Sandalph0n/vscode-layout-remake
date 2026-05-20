import { GridView } from './gridview'
import { Grid, Direction } from './grid'
import type { IView, IViewSize, IGridViewOptions, ISerializedBranchNode, ISerializedLeafNode, ISerializedNode } from './type'

// ─── Types ────────────────────────────────────────────────────────

export interface ISerializedGrid {
    root: ISerializedBranchNode
    width: number
    height: number
}

// ─── SerializableGrid ─────────────────────────────────────────────

/**
 * Extends Grid with `serialize()` / `SerializableGrid.deserialize()`.
 * Serialize to persist the layout; deserialize on startup to restore it.
 *
 * Usage:
 * ```ts
 * // Save
 * const json = grid.serialize()
 * localStorage.setItem('layout', JSON.stringify(json))
 *
 * // Restore
 * const json = JSON.parse(localStorage.getItem('layout')!)
 * const grid = SerializableGrid.deserialize(json, (leaf, i) => views[i], options)
 * grid.layout(width, height)
 * ```
 */
export class SerializableGrid<T extends IView = IView> extends Grid<T> {

    /**
     * Returns the full layout tree as plain JSON-serializable data.
     * Leaf nodes carry only `size`; the caller is responsible for mapping
     * them back to actual view instances (via the index passed to the
     * `deserializer` factory in `deserialize`).
     */
    serialize(): ISerializedGrid {
        return {
            root: this.gridview.serialize(),
            width: this.gridview.width,
            height: this.gridview.height,
        }
    }

    /**
     * Reconstruct a SerializableGrid from previously serialized data.
     *
     * @param json         Output of `serialize()`.
     * @param deserializer Called once per leaf in depth-first order (index 0, 1, 2 …).
     *                     Return the view that should occupy that leaf.
     * @param options      Optional GridView options (e.g. proportionalLayout).
     */
    static deserialize<T extends IView>(
        json: ISerializedGrid,
        deserializer: (leaf: ISerializedLeafNode, index: number) => T,
        options?: IGridViewOptions,
    ): SerializableGrid<T> {
        // Collect all leaf nodes depth-first to build the ordered views array
        const serializedLeaves: ISerializedLeafNode[] = []
        collectLeaves(json.root, serializedLeaves)

        const views = serializedLeaves.map((leaf, i) => deserializer(leaf, i))

        const descriptor = {
            root: json.root,
            size: json.width,
            views,
        }

        const gv = GridView.deserialize(descriptor, options)
        gv.layout(json.width, json.height)

        return new SerializableGrid<T>(gv)
    }
}

// ─── Helpers ──────────────────────────────────────────────────────

function collectLeaves(node: ISerializedNode, out: ISerializedLeafNode[]): void {
    if (node.type === 'leaf') {
        out.push(node)
    } else {
        for (const child of node.data) {
            collectLeaves(child, out)
        }
    }
}
