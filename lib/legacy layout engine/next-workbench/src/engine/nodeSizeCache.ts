import { isLeafNode } from "./treeUtils";
import { LayoutNode, Direction } from "./types";



const minCacheRef = new WeakMap<LayoutNode, { row?: number; col?: number }>()
const maxCacheRef = new WeakMap<LayoutNode, { row?: number; col?: number }>()

export function getMinSizePx(node: LayoutNode, dir: Direction): number {
    const cached = minCacheRef.get(node)
    if (cached && cached[dir] !== undefined) {
        return cached[dir]
    }
    const selfMinPx = node.selfMinPx?.[dir] ?? 0;
    if (selfMinPx < 0) {
        throw Error("calMinSizePx: a node found with a negative min size");
    }
    if (isLeafNode(node)) {
        return selfMinPx;
    }
    let totalChildMinSizePx = 0;
    if (node.dir == dir) {
        // in case the current node's direction is the same as the orignal direction
        // all the min size are stacked, so they are are sum up
        for (let i = 0; i < node.children.length; i++) {
            const child = node.children[i]
            totalChildMinSizePx += Math.max(getMinSizePx(child, dir), node.minSizesPxAlongDir?.[i] ?? 0)
        }
    }
    else {
        // in case the current node's direction is different from the original one
        // then it should be the maximum of (min size of its children)
        let max = 0
        for (const child of node.children) {
            const childMin = getMinSizePx(child, dir)
            if (childMin > max) {
                max = childMin;
            }
        }
        totalChildMinSizePx = max;
    }
    const result = Math.max(totalChildMinSizePx, selfMinPx);
    // const prevCached = 
    minCacheRef.set(node, {
        ...(cached ?? {}),
        [dir]: result,
    })
    return result
}



export function getMaxSizePx(node: LayoutNode, dir: Direction): number {
    const cached = maxCacheRef.get(node)
    if (cached && cached[dir] !== undefined) {
        return cached[dir]
    }

    // No explicit per-node selfMax in your current model -> treat as unbounded.
    const selfMaxPx = Number.MAX_SAFE_INTEGER

    if (isLeafNode(node)) {
        // Optional: cache leaf too (not required, but consistent)
        maxCacheRef.set(node, { ...(cached ?? {}), [dir]: selfMaxPx })
        return selfMaxPx
    }

    const n = node.children.length
    const maxList = node.maxSizesPxAlongDir ?? Array(n).fill(Number.MAX_SAFE_INTEGER)

    let result: number

    if (node.dir === dir) {
        // Same orientation: sizes stack => max is SUM of each child's max (clamped by parent's max list)
        let total = 0
        for (let i = 0; i < n; i++) {
            const childMax = getMaxSizePx(node.children[i], dir)
            const effectiveMax = Math.min(childMax, maxList[i] ?? Number.MAX_SAFE_INTEGER)
            total += effectiveMax
        }
        result = Math.min(total, selfMaxPx)
    } else {
        // Perpendicular: container size is shared => limited by the tightest child max
        let minOfMax = Number.MAX_SAFE_INTEGER
        for (let i = 0; i < n; i++) {
            const childMax = getMaxSizePx(node.children[i], dir)
            const effectiveMax = Math.min(childMax, maxList[i] ?? Number.MAX_SAFE_INTEGER)
            if (effectiveMax < minOfMax) {
                minOfMax = effectiveMax
            }
        }
        result = Math.min(minOfMax, selfMaxPx)
    }

    maxCacheRef.set(node, {
        ...(cached ?? {}),
        [dir]: result,
    })

    return result
}