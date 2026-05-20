import { IView, ISplitViewOptions, Orientation, LayoutPriority, Sizing } from "./type"
import { clamp, pushToEnd, pushToStart, range } from "../layoutUtils"

// ─── internal types ───────────────────────────────────────────────

type ViewItemSize = number | { cachedVisibleSize: number }

interface ISashDragSnapState {
    readonly index: number
    readonly limitDelta: number
    readonly size: number
}

interface SashDragState {
    index: number
    start: number
    current: number
    sizes: number[]
    minDelta: number
    maxDelta: number
    snapBefore: ISashDragSnapState | undefined
    snapAfter: ISashDragSnapState | undefined
}

// ─── ViewItem ─────────────────────────────────────────────────────

class ViewItem {
    private _size: number
    private _cachedVisibleSize: number | undefined = undefined

    get size(): number { return this._size }
    set size(size: number) { this._size = size }

    get cachedVisibleSize(): number | undefined { return this._cachedVisibleSize }
    get visible(): boolean { return this._cachedVisibleSize === undefined }

    // Returns 0 when hidden — used in resize calculations so hidden views can't receive space.
    get minimumSize(): number { return this.visible ? this.view.minimumSize : 0 }
    get maximumSize(): number { return this.visible ? this.view.maximumSize : 0 }

    // Always returns the real constraint regardless of visibility — used in snap threshold math.
    get viewMinimumSize(): number { return this.view.minimumSize }
    get viewMaximumSize(): number { return this.view.maximumSize }

    get priority() { return this.view.priority }
    get proportionalLayout(): boolean { return this.view.proportionalLayout ?? true }
    get snap(): boolean { return !!this.view.snap }

    constructor(
        readonly view: IView,
        size: ViewItemSize,
        private readonly unsubscribe: () => void
    ) {
        if (typeof size === 'number') {
            this._size = size
            this._cachedVisibleSize = undefined
        } else {
            this._size = 0
            this._cachedVisibleSize = size.cachedVisibleSize
        }
    }

    setVisible(visible: boolean, size?: number): void {
        if (visible === this.visible) return
        if (visible) {
            this._size = clamp(this._cachedVisibleSize!, this.view.minimumSize, this.view.maximumSize)
            this._cachedVisibleSize = undefined
        } else {
            this._cachedVisibleSize = typeof size === 'number' ? size : this._size
            this._size = 0
        }
        this.view.setVisible?.(visible)
    }

    layout(offset: number): void {
        this.view.layout(this.size, offset)
    }

    dispose(): void { this.unsubscribe() }
}

// ─── SplitView ────────────────────────────────────────────────────

export class SplitView {
    private size = 0
    private viewItems: ViewItem[] = []
    private _contentSize = 0
    private proportions: (number | undefined)[] | undefined = undefined
    private sashDragState: SashDragState | undefined
    readonly orientation: Orientation
    private proportionalLayout: boolean

    get contentSize(): number { return this._contentSize }
    get length(): number { return this.viewItems.length }

    constructor(options: ISplitViewOptions = {}) {
        this.orientation = options.orientation ?? Orientation.VERTICAL
        this.proportionalLayout = options.proportionalLayout ?? true

        if (options.descriptor) {
            this.size = options.descriptor.size
            for (const [index, viewDescriptor] of options.descriptor.views.entries()) {
                const sizing: number | Sizing = viewDescriptor.visible === false
                    ? { type: 'invisible', cachedVisibleSize: viewDescriptor.size }
                    : viewDescriptor.size
                this.doAddView(viewDescriptor.view, sizing, index, true)
            }
            this._contentSize = this.viewItems.reduce((sum, i) => sum + i.size, 0)
            this.saveProportions()
        }
    }

    // ─── Public API ───────────────────────────────────────────────

    addView(view: IView, size: number | Sizing, index = this.viewItems.length, skipLayout = false): void {
        this.doAddView(view, size, index, skipLayout)
    }

    removeView(index: number, sizing?: Sizing): IView {
        if (index < 0 || index >= this.viewItems.length) throw new Error('Index out of bounds')

        const referenceViewItem = sizing?.type === 'split' ? this.viewItems[sizing.index] : undefined
        const removed = this.viewItems.splice(index, 1)[0]

        if (referenceViewItem) referenceViewItem.size += removed.size

        this.relayout()
        if (sizing?.type === 'distribute') this.distributeViewSizes()

        const view = removed.view
        removed.dispose()
        return view
    }

    resizeView(index: number, size: number): void {
        if (index < 0 || index >= this.viewItems.length) return

        const indexes = range(0, this.viewItems.length).filter(i => i !== index)
        const lowPriorityIndexes = [...indexes.filter(i => this.viewItems[i].priority === LayoutPriority.Low), index]
        const highPriorityIndexes = indexes.filter(i => this.viewItems[i].priority === LayoutPriority.High)

        const item = this.viewItems[index]
        item.size = clamp(Math.round(size), item.minimumSize, Math.min(item.maximumSize, this.size))
        this.relayout(lowPriorityIndexes, highPriorityIndexes)
    }

    setViewVisible(index: number, visible: boolean): void {
        const item = this.viewItems[index]
        if (!item) return
        item.setVisible(visible)
        this.distributeEmptySpace(index)
        this.layoutViews()
        this.saveProportions()
    }

    getViewSize(index: number): number {
        if (index < 0 || index >= this.viewItems.length) return -1
        return this.viewItems[index].size
    }

    getViewCachedVisibleSize(index: number): number | undefined {
        if (index < 0 || index >= this.viewItems.length) return undefined
        return this.viewItems[index].cachedVisibleSize
    }

    distributeViewSizes(): void {
        const flexibleItems = this.viewItems.filter(i => i.maximumSize - i.minimumSize > 0)
        if (flexibleItems.length === 0) return
        const size = Math.floor(flexibleItems.reduce((s, i) => s + i.size, 0) / flexibleItems.length)
        for (const item of flexibleItems) {
            item.size = clamp(size, item.minimumSize, item.maximumSize)
        }
        const indexes = range(0, this.viewItems.length)
        this.relayout(
            indexes.filter(i => this.viewItems[i].priority === LayoutPriority.Low),
            indexes.filter(i => this.viewItems[i].priority === LayoutPriority.High)
        )
    }

    /** Called when the container element changes size. */
    layout(size: number): void {
        const previousSize = Math.max(this.size, this._contentSize)
        this.size = size

        if (size !== previousSize) {
            if (!this.proportions) {
                const indexes = range(0, this.viewItems.length)
                const lowPriorityIndexes = indexes.filter(i => this.viewItems[i].priority === LayoutPriority.Low)
                const highPriorityIndexes = indexes.filter(i => this.viewItems[i].priority === LayoutPriority.High)
                this.resize(this.viewItems.length - 1, size - previousSize, undefined, lowPriorityIndexes, highPriorityIndexes)
            } else {
                let total = 0
                let availableSize = size
                for (let i = 0; i < this.viewItems.length; i++) {
                    const proportion = this.proportions[i]
                    if (typeof proportion === 'number') {
                        total += proportion
                    } else {
                        availableSize -= this.viewItems[i].size
                    }
                }
                for (let i = 0; i < this.viewItems.length; i++) {
                    const item = this.viewItems[i]
                    const proportion = this.proportions[i]
                    if (typeof proportion === 'number' && total > 0) {
                        item.size = clamp(Math.round(proportion * availableSize / total), item.minimumSize, item.maximumSize)
                    }
                }
            }
        }

        this.distributeEmptySpace()
        this.layoutViews()
        this.saveProportions()
    }

    /** Called by the React sash on pointerdown. Caches sizes and computes snap/limit state. */
    startSashDrag(index: number, startPosition: number): void {
        const sizes = this.viewItems.map(i => i.size)
        const upIndexes = range(index, -1)
        const downIndexes = range(index + 1, this.viewItems.length)

        const minDeltaUp = upIndexes.reduce((r, i) => r + (this.viewItems[i].minimumSize - sizes[i]), 0)
        const maxDeltaUp = upIndexes.reduce((r, i) => r + (this.viewItems[i].viewMaximumSize - sizes[i]), 0)
        const maxDeltaDown = downIndexes.length === 0 ? Number.POSITIVE_INFINITY
            : downIndexes.reduce((r, i) => r + (sizes[i] - this.viewItems[i].minimumSize), 0)
        const minDeltaDown = downIndexes.length === 0 ? Number.NEGATIVE_INFINITY
            : downIndexes.reduce((r, i) => r + (sizes[i] - this.viewItems[i].viewMaximumSize), 0)

        const minDelta = Math.max(minDeltaUp, minDeltaDown)
        const maxDelta = Math.min(maxDeltaDown, maxDeltaUp)

        const snapBeforeIndex = this.findFirstSnapIndex(upIndexes)
        const snapAfterIndex = this.findFirstSnapIndex(downIndexes)

        let snapBefore: ISashDragSnapState | undefined
        let snapAfter: ISashDragSnapState | undefined

        if (typeof snapBeforeIndex === 'number') {
            const viewItem = this.viewItems[snapBeforeIndex]
            const halfSize = Math.floor(viewItem.viewMinimumSize / 2)
            snapBefore = {
                index: snapBeforeIndex,
                limitDelta: viewItem.visible ? minDelta - halfSize : minDelta + halfSize,
                size: viewItem.size
            }
        }

        if (typeof snapAfterIndex === 'number') {
            const viewItem = this.viewItems[snapAfterIndex]
            const halfSize = Math.floor(viewItem.viewMinimumSize / 2)
            snapAfter = {
                index: snapAfterIndex,
                limitDelta: viewItem.visible ? maxDelta + halfSize : maxDelta - halfSize,
                size: viewItem.size
            }
        }

        this.sashDragState = {
            index, start: startPosition, current: startPosition,
            sizes, minDelta, maxDelta, snapBefore, snapAfter
        }
    }

    /** Called by the React sash on pointermove. */
    moveSashDrag(currentPosition: number): void {
        if (!this.sashDragState) return
        const { index, start, sizes, minDelta, maxDelta, snapBefore, snapAfter } = this.sashDragState
        this.sashDragState.current = currentPosition

        this.resize(index, currentPosition - start, sizes, undefined, undefined, minDelta, maxDelta, snapBefore, snapAfter)
        this.distributeEmptySpace()
        this.layoutViews()
    }

    /** Called by the React sash on pointerup. */
    endSashDrag(): void {
        this.saveProportions()
        this.sashDragState = undefined
    }

    /**
     * Returns false when dragging this sash can cause no observable change.
     *
     * Rules:
     * 1. If there is any physical movement range (minDelta < maxDelta) → enabled.
     * 2. If all views on the "up" side are permanently fixed (viewMin === viewMax)
     *    → disabled, even if a snap view exists on the "down" side.  This prevents
     *    a frozen sash from triggering snap on its neighbour via raw pointer delta.
     * 3. Same symmetrically for the "down" side.
     * 4. If a snap view is reachable on either side → enabled (snap restore/collapse).
     */
    isSashEnabled(index: number): boolean {
        if (index < 0 || index >= this.viewItems.length - 1) return false
        const sizes = this.viewItems.map(i => i.size)
        const upIdx   = range(index, -1)
        const downIdx = range(index + 1, this.viewItems.length)

        const minDeltaUp   = upIdx.reduce(  (r, i) => r + (this.viewItems[i].minimumSize - sizes[i]), 0)
        const maxDeltaUp   = upIdx.reduce(  (r, i) => r + (this.viewItems[i].maximumSize - sizes[i]), 0)
        const maxDeltaDown = downIdx.reduce((r, i) => r + (sizes[i] - this.viewItems[i].minimumSize), 0)
        const minDeltaDown = downIdx.reduce((r, i) => r + (sizes[i] - this.viewItems[i].maximumSize), 0)

        const minDelta = Math.max(minDeltaUp, minDeltaDown)
        const maxDelta = Math.min(maxDeltaDown, maxDeltaUp)

        if (minDelta < maxDelta) return true

        // No physical movement. Check snap — but only if each side has at least one
        // non-permanently-fixed view (viewMin < viewMax), so the sash isn't frozen.
        const flexUp   = upIdx.some(  i => this.viewItems[i].viewMinimumSize < this.viewItems[i].viewMaximumSize)
        const flexDown = downIdx.some(i => this.viewItems[i].viewMinimumSize < this.viewItems[i].viewMaximumSize)

        if (!flexUp || !flexDown) return false

        return typeof this.findFirstSnapIndex(upIdx)   === 'number'
            || typeof this.findFirstSnapIndex(downIdx) === 'number'
    }

    isViewVisible(index: number): boolean {
        if (index < 0 || index >= this.viewItems.length) return false
        return this.viewItems[index].visible
    }

    moveView(from: number, to: number): void {
        if (from === to) return
        const item = this.viewItems.splice(from, 1)[0]
        this.viewItems.splice(to, 0, item)
        this.relayout()
    }

    dispose(): void {
        for (const item of this.viewItems) item.dispose()
        this.viewItems = []
    }

    // ─── Private ──────────────────────────────────────────────────

    private onViewChange(item: ViewItem, size: number | undefined): void {
        const index = this.viewItems.indexOf(item)
        if (index < 0) return
        size = typeof size === 'number' ? size : item.size
        size = clamp(size, item.minimumSize, item.maximumSize)
        item.size = size
        this.relayout([index])
    }

    private doAddView(view: IView, size: number | Sizing, index = this.viewItems.length, skipLayout = false): void {
        let viewSize: ViewItemSize

        if (typeof size === 'number') {
            viewSize = size
        } else if (size.type === 'split') {
            viewSize = this.getViewSize(size.index) / 2
        } else if (size.type === 'invisible') {
            viewSize = { cachedVisibleSize: size.cachedVisibleSize }
        } else {
            viewSize = view.minimumSize
        }

        const unsubscribe = view.onDidChange(newSize => {
            const found = this.viewItems.find(i => i.view === view)
            if (found) this.onViewChange(found, newSize)
        })
        const item = new ViewItem(view, viewSize, unsubscribe)
        this.viewItems.splice(index, 0, item)

        const highPriorityIndexes = typeof size !== 'number' && size.type === 'split'
            ? [size.index] : undefined

        if (!skipLayout) {
            this.relayout([index], highPriorityIndexes)
        }
        if (!skipLayout && typeof size !== 'number' && size.type === 'distribute') {
            this.distributeViewSizes()
        }
    }

    private relayout(lowPriorityIndexes?: number[], highPriorityIndexes?: number[]): void {
        const contentSize = this.viewItems.reduce((r, i) => r + i.size, 0)
        this.resize(this.viewItems.length - 1, this.size - contentSize, undefined, lowPriorityIndexes, highPriorityIndexes)
        this.distributeEmptySpace()
        this.layoutViews()
        this.saveProportions()
    }

    private resize(
        index: number,
        delta: number,
        sizes = this.viewItems.map(i => i.size),
        lowPriorityIndexes?: number[],
        highPriorityIndexes?: number[],
        overloadMinDelta = Number.NEGATIVE_INFINITY,
        overloadMaxDelta = Number.POSITIVE_INFINITY,
        snapBefore?: ISashDragSnapState,
        snapAfter?: ISashDragSnapState
    ): number {
        if (index < 0 || index >= this.viewItems.length) return 0

        const upIndexes = range(index, -1)
        const downIndexes = range(index + 1, this.viewItems.length)

        if (highPriorityIndexes) {
            for (const idx of highPriorityIndexes) {
                pushToStart(upIndexes, idx)
                pushToStart(downIndexes, idx)
            }
        }
        if (lowPriorityIndexes) {
            for (const idx of lowPriorityIndexes) {
                pushToEnd(upIndexes, idx)
                pushToEnd(downIndexes, idx)
            }
        }

        const upItems = upIndexes.map(i => this.viewItems[i])
        const upSizes = upIndexes.map(i => sizes[i])
        const downItems = downIndexes.map(i => this.viewItems[i])
        const downSizes = downIndexes.map(i => sizes[i])

        const minDeltaUp = upIndexes.reduce((r, i) => r + (this.viewItems[i].minimumSize - sizes[i]), 0)
        const maxDeltaUp = upIndexes.reduce((r, i) => r + (this.viewItems[i].maximumSize - sizes[i]), 0)
        const maxDeltaDown = downIndexes.length === 0 ? Number.POSITIVE_INFINITY
            : downIndexes.reduce((r, i) => r + (sizes[i] - this.viewItems[i].minimumSize), 0)
        const minDeltaDown = downIndexes.length === 0 ? Number.NEGATIVE_INFINITY
            : downIndexes.reduce((r, i) => r + (sizes[i] - this.viewItems[i].maximumSize), 0)

        const minDelta = Math.max(minDeltaUp, minDeltaDown, overloadMinDelta)
        const maxDelta = Math.min(maxDeltaDown, maxDeltaUp, overloadMaxDelta)

        let snapped = false

        if (snapBefore) {
            const snapView = this.viewItems[snapBefore.index]
            const visible = delta >= snapBefore.limitDelta
            snapped = visible !== snapView.visible
            snapView.setVisible(visible, snapBefore.size)
        }

        if (!snapped && snapAfter) {
            const snapView = this.viewItems[snapAfter.index]
            const visible = delta < snapAfter.limitDelta
            snapped = visible !== snapView.visible
            snapView.setVisible(visible, snapAfter.size)
        }

        if (snapped) {
            return this.resize(index, delta, sizes, lowPriorityIndexes, highPriorityIndexes, overloadMinDelta, overloadMaxDelta)
        }

        delta = clamp(delta, minDelta, maxDelta)

        for (let i = 0, deltaUp = delta; i < upItems.length; i++) {
            const item = upItems[i]
            const size = clamp(upSizes[i] + deltaUp, item.minimumSize, item.maximumSize)
            deltaUp -= size - upSizes[i]
            item.size = size
        }

        for (let i = 0, deltaDown = delta; i < downItems.length; i++) {
            const item = downItems[i]
            const size = clamp(downSizes[i] - deltaDown, item.minimumSize, item.maximumSize)
            deltaDown += size - downSizes[i]
            item.size = size
        }

        return delta
    }

    private distributeEmptySpace(lowPriorityIndex?: number): void {
        const contentSize = this.viewItems.reduce((r, i) => r + i.size, 0)
        let emptyDelta = this.size - contentSize

        const indexes = range(this.viewItems.length - 1, -1)
        const lowPriorityIndexes = indexes.filter(i => this.viewItems[i].priority === LayoutPriority.Low)
        const highPriorityIndexes = indexes.filter(i => this.viewItems[i].priority === LayoutPriority.High)

        for (const index of highPriorityIndexes) pushToStart(indexes, index)
        for (const index of lowPriorityIndexes) pushToEnd(indexes, index)
        if (typeof lowPriorityIndex === 'number') pushToEnd(indexes, lowPriorityIndex)

        for (let i = 0; emptyDelta !== 0 && i < indexes.length; i++) {
            const item = this.viewItems[indexes[i]]
            const size = clamp(item.size + emptyDelta, item.minimumSize, item.maximumSize)
            emptyDelta -= size - item.size
            item.size = size
        }
    }

    private layoutViews(): void {
        this._contentSize = this.viewItems.reduce((r, i) => r + i.size, 0)
        let offset = 0
        for (const item of this.viewItems) {
            item.layout(offset)
            offset += item.size
        }
    }

    private saveProportions(): void {
        if (this.proportionalLayout && this._contentSize > 0) {
            this.proportions = this.viewItems.map(v =>
                v.proportionalLayout && v.visible ? v.size / this._contentSize : undefined
            )
        }
    }

    private findFirstSnapIndex(indexes: number[]): number | undefined {
        for (const index of indexes) {
            const item = this.viewItems[index]
            if (!item.visible) continue
            if (item.snap) return index
        }
        for (const index of indexes) {
            const item = this.viewItems[index]
            if (item.visible && item.maximumSize - item.minimumSize > 0) return undefined
            if (!item.visible && item.snap) return index
        }
        return undefined
    }
}
