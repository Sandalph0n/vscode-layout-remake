import { SplitView, Orientation, LayoutPriority } from '../splitview'
import type { IView as ISplitViewIView, Sizing } from '../splitview'
import type { IView, IViewSize, GridLocation, IGridViewOptions, IGridViewDescriptor, ISerializedNode, ISerializedBranchNode } from './type'

// ─── INode interface ──────────────────────────────────────────────

interface INode {
    readonly orientation: Orientation
    readonly minimumWidth: number
    readonly maximumWidth: number
    readonly minimumHeight: number
    readonly maximumHeight: number
    doLayout(width: number, height: number, top: number, left: number): void
    dispose(): void
}

// ─── LeafNode ─────────────────────────────────────────────────────

class LeafNode implements INode {
    constructor(
        readonly view: IView,
        readonly orientation: Orientation,
        _orthogonalSize: number,
    ) {}

    get minimumWidth():  number { return this.view.minimumWidth  }
    get maximumWidth():  number { return this.view.maximumWidth  }
    get minimumHeight(): number { return this.view.minimumHeight }
    get maximumHeight(): number { return this.view.maximumHeight }

    doLayout(width: number, height: number, top: number, left: number): void {
        this.view.layout(width, height, top, left)
    }

    dispose(): void {}
}

// ─── BranchNode ───────────────────────────────────────────────────

class BranchNode implements INode {
    private _width = 0
    private _height = 0
    private _top = 0
    private _left = 0

    private splitView: SplitView
    // Not private so GridView can walk the tree
    children: INode[] = []

    constructor(
        readonly orientation: Orientation,
        readonly proportionalLayout: boolean,
        size: number,          // size along own axis
        orthogonalSize: number // size along orthogonal axis
    ) {
        if (orientation === Orientation.HORIZONTAL) {
            this._width = size
            this._height = orthogonalSize
        } else {
            this._height = size
            this._width = orthogonalSize
        }

        this.splitView = new SplitView({ orientation, proportionalLayout })
    }

    get length(): number { return this.children.length }

    get minimumWidth(): number {
        if (this.orientation === Orientation.VERTICAL) {
            return Math.max(...this.children.map(c => c.minimumWidth), 0)
        } else {
            return this.children.reduce((s, c) => s + c.minimumWidth, 0)
        }
    }

    get maximumWidth(): number {
        if (this.orientation === Orientation.VERTICAL) {
            return Math.min(...this.children.map(c => c.maximumWidth))
        } else {
            return this.children.reduce((s, c) => s + c.maximumWidth, 0)
        }
    }

    get minimumHeight(): number {
        if (this.orientation === Orientation.HORIZONTAL) {
            return Math.max(...this.children.map(c => c.minimumHeight), 0)
        } else {
            return this.children.reduce((s, c) => s + c.minimumHeight, 0)
        }
    }

    get maximumHeight(): number {
        if (this.orientation === Orientation.HORIZONTAL) {
            return Math.min(...this.children.map(c => c.maximumHeight))
        } else {
            return this.children.reduce((s, c) => s + c.maximumHeight, 0)
        }
    }

    doLayout(width: number, height: number, top: number, left: number): void {
        this._width = width
        this._height = height
        this._top = top
        this._left = left
        const size = this.orientation === Orientation.HORIZONTAL ? width : height
        this.splitView.layout(size)
    }

    addChild(node: INode, size: number | Sizing, index: number, skipLayout = false): void {
        const adapter = this.makeAdapter(node)
        this.splitView.addView(adapter, size, index, skipLayout)
        this.children.splice(index, 0, node)
    }

    removeChild(index: number, sizing?: Sizing): INode {
        this.splitView.removeView(index, sizing)
        const [removed] = this.children.splice(index, 1)
        return removed
    }

    moveChild(from: number, to: number): void {
        this.splitView.moveView(from, to)
        const [child] = this.children.splice(from, 1)
        this.children.splice(to, 0, child)
    }

    resizeChild(index: number, size: number): void {
        this.splitView.resizeView(index, size)
    }

    getChildSize(index: number): number {
        return this.splitView.getViewSize(index)
    }

    isChildVisible(index: number): boolean {
        return this.splitView.isViewVisible(index)
    }

    getChildCachedVisibleSize(index: number): number | undefined {
        return this.splitView.getViewCachedVisibleSize(index)
    }

    setChildVisible(index: number, visible: boolean): void {
        this.splitView.setViewVisible(index, visible)
    }

    startSashDrag(index: number, pos: number): void {
        this.splitView.startSashDrag(index, pos)
    }

    moveSashDrag(pos: number): void {
        this.splitView.moveSashDrag(pos)
    }

    endSashDrag(): void {
        this.splitView.endSashDrag()
    }

    isSashEnabled(index: number): boolean {
        return this.splitView.isSashEnabled(index)
    }

    dispose(): void {
        for (const child of this.children) child.dispose()
        this.splitView.dispose()
    }

    private makeAdapter(child: INode): ISplitViewIView {
        const isV = this.orientation === Orientation.VERTICAL
        return {
            get minimumSize() { return isV ? child.minimumHeight : child.minimumWidth },
            get maximumSize() { return isV ? child.maximumHeight : child.maximumWidth },
            priority: LayoutPriority.Normal,
            proportionalLayout: true,
            get snap() { return child instanceof LeafNode ? !!child.view.snap : false },
            onDidChange: () => () => {},
            layout: (size: number, offset: number): void => {
                if (isV) {
                    child.doLayout(this._width, size, this._top + offset, this._left)
                } else {
                    child.doLayout(size, this._height, this._top, this._left + offset)
                }
            },
        }
    }
}

// ─── GridView ─────────────────────────────────────────────────────

export class GridView {
    private root: BranchNode
    private _width = 0
    private _height = 0
    private readonly proportionalLayout: boolean
    private views = new Map<IView, LeafNode>()

    constructor(options: IGridViewOptions = {}) {
        this.proportionalLayout = options.proportionalLayout ?? true
        this.root = new BranchNode(Orientation.HORIZONTAL, this.proportionalLayout, 0, 0)
    }

    get width(): number { return this._width }
    get height(): number { return this._height }

    // ─── Layout ───────────────────────────────────────────────────

    layout(width: number, height: number): void {
        this._width = width
        this._height = height
        this.root.doLayout(width, height, 0, 0)
    }

    // ─── View mutations ───────────────────────────────────────────

    addView(view: IView, size: number | Sizing, location: GridLocation): void {
        const [rest, index] = tail(location)
        const [, parent] = this.getNode(rest)

        if (!(parent instanceof BranchNode)) throw new Error('Location must point to a branch node')

        const orthogonalSize = parent.orientation === Orientation.HORIZONTAL
            ? this._height : this._width

        const leaf = new LeafNode(view, flip(parent.orientation), orthogonalSize)
        parent.addChild(leaf, size, index)
        this.views.set(view, leaf)
    }

    removeView(location: GridLocation, sizing?: Sizing): IView {
        const [rest, index] = tail(location)
        const [, parent] = this.getNode(rest)

        if (!(parent instanceof BranchNode)) throw new Error('Location must point to a branch node')

        const removed = parent.removeChild(index, sizing)
        if (!(removed instanceof LeafNode)) throw new Error('Expected a leaf node')

        this.views.delete(removed.view)
        removed.dispose()
        return removed.view
    }

    moveView(from: GridLocation, to: GridLocation): void {
        const view = this.removeView(from)
        this.addView(view, 0, to)
    }

    resizeView(location: GridLocation, size: IViewSize): void {
        const [rest, index] = tail(location)
        const [, parent] = this.getNode(rest)
        if (!(parent instanceof BranchNode)) return

        if (parent.orientation === Orientation.HORIZONTAL && size.width !== undefined) {
            parent.resizeChild(index, size.width)
        } else if (parent.orientation === Orientation.VERTICAL && size.height !== undefined) {
            parent.resizeChild(index, size.height)
        }
    }

    getViewSize(location: GridLocation): IViewSize {
        const [rest, index] = tail(location)
        const [, parent] = this.getNode(rest)
        if (!(parent instanceof BranchNode)) return {}

        const size = parent.getChildSize(index)
        return parent.orientation === Orientation.HORIZONTAL
            ? { width: size }
            : { height: size }
    }

    isViewVisible(location: GridLocation): boolean {
        const [rest, index] = tail(location)
        const [, parent] = this.getNode(rest)
        if (!(parent instanceof BranchNode)) return true
        return parent.isChildVisible(index)
    }

    setViewVisible(location: GridLocation, visible: boolean): void {
        const [rest, index] = tail(location)
        const [, parent] = this.getNode(rest)
        if (!(parent instanceof BranchNode)) return
        parent.setChildVisible(index, visible)
    }

    // ─── Location helpers ─────────────────────────────────────────

    getViewLocation(view: IView): GridLocation {
        const leaf = this.views.get(view)
        if (!leaf) throw new Error('View not found in grid')
        const loc = this.walkTree(this.root, leaf, [])
        if (loc === null) throw new Error('Leaf not found in tree structure')
        return loc
    }

    getParentOrientation(location: GridLocation): Orientation {
        const parentPath = location.slice(0, -1)
        const [, parent] = this.getNode(parentPath)
        return (parent as BranchNode).orientation
    }

    // ─── Orthogonal split ─────────────────────────────────────────

    /**
     * Wraps the leaf at `location` in a new BranchNode with `orientation`,
     * then inserts `view` as a sibling at `insertIndex` (0 = before, 1 = after).
     */
    splitView(location: GridLocation, orientation: Orientation, view: IView, size: number, insertIndex: 0 | 1): void {
        const [rest, leafIndex] = tail(location)
        const [, parent] = this.getNode(rest)
        if (!(parent instanceof BranchNode)) throw new Error('Invalid location for splitView')

        const leafSize = parent.getChildSize(leafIndex)
        const removed = parent.removeChild(leafIndex)
        if (!(removed instanceof LeafNode)) throw new Error('Expected leaf node at location')

        // New branch sits in parent's orthogonal axis.
        // If parent is HORIZONTAL (splits left/right), the branch takes the full height.
        // If parent is VERTICAL (splits top/bottom), the branch takes the full width.
        const branchOwnAxisSize = parent.orientation === Orientation.HORIZONTAL
            ? this._height : this._width

        const newBranch = new BranchNode(orientation, this.proportionalLayout, branchOwnAxisSize, leafSize)

        const childOrientation = flip(orientation)
        const newLeaf = new LeafNode(view, childOrientation, leafSize)
        const originalLeaf = new LeafNode(removed.view, childOrientation, leafSize)

        const remainingSize = Math.max(leafSize - size, 0)
        if (insertIndex === 0) {
            newBranch.addChild(newLeaf, size, 0)
            newBranch.addChild(originalLeaf, remainingSize, 1)
        } else {
            newBranch.addChild(originalLeaf, remainingSize, 0)
            newBranch.addChild(newLeaf, size, 1)
        }

        parent.addChild(newBranch, leafSize, leafIndex)
        this.views.set(view, newLeaf)
        this.views.set(removed.view, originalLeaf)
    }

    // ─── Sash drag (pass-through to BranchNode) ───────────────────

    startBranchSashDrag(branchPath: GridLocation, sashIndex: number, pos: number): void {
        const [, node] = this.getNode(branchPath)
        if (node instanceof BranchNode) node.startSashDrag(sashIndex, pos)
    }

    moveBranchSashDrag(branchPath: GridLocation, pos: number): void {
        const [, node] = this.getNode(branchPath)
        if (node instanceof BranchNode) node.moveSashDrag(pos)
    }

    endBranchSashDrag(branchPath: GridLocation): void {
        const [, node] = this.getNode(branchPath)
        if (node instanceof BranchNode) node.endSashDrag()
    }

    isBranchSashEnabled(branchPath: GridLocation, sashIndex: number): boolean {
        const [, node] = this.getNode(branchPath)
        if (node instanceof BranchNode) return node.isSashEnabled(sashIndex)
        return false
    }

    // ─── Serialization ────────────────────────────────────────────

    serialize(): ISerializedBranchNode {
        return this.serializeNode(this.root, null, -1) as ISerializedBranchNode
    }

    static deserialize(descriptor: IGridViewDescriptor, options?: IGridViewOptions): GridView {
        const gv = new GridView(options)
        let idx = 0

        const deserializeNode = (node: ISerializedNode, parentOrientation: Orientation, size: number): INode => {
            if (node.type === 'leaf') {
                const view = descriptor.views[idx++]
                const leaf = new LeafNode(view, flip(parentOrientation), size)
                gv.views.set(view, leaf)
                return leaf
            } else {
                const branch = new BranchNode(node.orientation, gv.proportionalLayout, size, 0)
                for (const child of node.data) {
                    const childNode = deserializeNode(child, node.orientation, child.size)
                    const sizing: number | Sizing = child.type === 'leaf' && child.visible === false
                        ? { type: 'invisible', cachedVisibleSize: child.size }
                        : child.size
                    branch.addChild(childNode as LeafNode, sizing, branch.length, true)
                }
                return branch
            }
        }

        const root = deserializeNode(descriptor.root, Orientation.VERTICAL, descriptor.size) as BranchNode
        gv.root.dispose()
        gv.root = root
        return gv
    }

    dispose(): void {
        this.root.dispose()
        this.views.clear()
    }

    // ─── Private helpers ──────────────────────────────────────────

    private getNode(location: GridLocation): [BranchNode | null, BranchNode | LeafNode] {
        let parent: BranchNode | null = null
        let node: BranchNode | LeafNode = this.root

        for (const index of location) {
            if (!(node instanceof BranchNode)) throw new Error('Invalid location: leaf reached before path ended')
            parent = node
            node = node.children[index] as BranchNode | LeafNode
        }

        return [parent, node]
    }

    private walkTree(node: INode, target: LeafNode, path: number[]): number[] | null {
        if (node === target) return path
        if (node instanceof LeafNode) return null
        const branch = node as BranchNode
        for (let i = 0; i < branch.children.length; i++) {
            const result = this.walkTree(branch.children[i], target, [...path, i])
            if (result !== null) return result
        }
        return null
    }

    private serializeNode(node: INode, parent: BranchNode | null, indexInParent: number): ISerializedNode {
        if (node instanceof LeafNode) {
            if (parent !== null && !parent.isChildVisible(indexInParent)) {
                const cachedSize = parent.getChildCachedVisibleSize(indexInParent) ?? 0
                return { type: 'leaf', size: cachedSize, visible: false }
            }
            const size = parent !== null
                ? parent.getChildSize(indexInParent)
                : (this.root.orientation === Orientation.HORIZONTAL ? this._width : this._height)
            return { type: 'leaf', size }
        }

        const size = parent !== null
            ? parent.getChildSize(indexInParent)
            : (this.root.orientation === Orientation.HORIZONTAL ? this._width : this._height)

        const branch = node as BranchNode
        return {
            type: 'branch',
            orientation: branch.orientation,
            size,
            data: branch.children.map((child, i) => this.serializeNode(child, branch, i)),
        }
    }
}

// ─── Utilities ────────────────────────────────────────────────────

function tail(location: GridLocation): [GridLocation, number] {
    if (location.length === 0) throw new Error('Location cannot be empty')
    return [location.slice(0, -1), location[location.length - 1]]
}

function flip(orientation: Orientation): Orientation {
    return orientation === Orientation.HORIZONTAL ? Orientation.VERTICAL : Orientation.HORIZONTAL
}
