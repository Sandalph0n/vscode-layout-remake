import { collapseSplit, expandSplit } from "./collapse";
import { updateNodeAtPathExtend } from "./treeUtils";
import type { LayoutNode, SplitNode, ResizeRequest,  } from "./types";
import { getMaxSizePx, getMinSizePx } from "./nodeSizeCache";


/**
 * Recursively calculate total minsize of every child element at a choosen direction
 * @param node A node to calculate minsize 
 * @returns A number of the minsize calculated
 */
// export function calMinSizePx(node: LayoutNode, dir: Direction): number {
//     // in case the node is leaf, then return it min size, fallback to 0
//     const selfMinPx = node.selfMinPx?.[dir] ?? 0;
//     if (isLeafNode(node)) {
//         return selfMinPx;
//     }

//     if (selfMinPx < 0) {
//         throw Error("calMinSizePx: a node found with a negative min size");
//     }
//     let totalChildMinSizePx = 0;


//     if (node.dir == dir) {
//         // in case the current node's direction is the same as the orignal direction
//         // all the min size are stacked, so they are are sum up
//         for (let i = 0; i < node.children.length; i++) {
//             const child = node.children[i]
//             totalChildMinSizePx += Math.max(calMinSizePx(child, dir), node.minSizesPxAlongDir?.[i] ?? 0)
//         }
//     }
//     else {
//         // in case the current node's direction is different from the original one
//         // then it should be the maximum of (min size of its children)
//         let max = 0
//         for (const child of node.children) {
//             const childMin = calMinSizePx(child, dir)
//             if (childMin > max) {
//                 max = childMin;
//             }
//         }
//         totalChildMinSizePx = max
//     }


//     return Math.max(totalChildMinSizePx, selfMinPx);
// }

/**
 * Recursively calculate the maximum allowed size (in px) of a node along a direction.
 * Returns Number.MAX_SAFE_INTEGER when there is effectively no upper bound.
 */
// export function calMaxSizePx(node: LayoutNode, dir: Direction): number {
//     // No explicit self max on node; treat as unbounded unless children/split limit it.
//     const selfMaxPx = Number.MAX_SAFE_INTEGER;
//     if (isLeafNode(node)) {
//         return selfMaxPx;
//     }

//     const n = node.children.length;
//     const maxList = node.maxSizesPxAlongDir ?? Array(n).fill(Number.MAX_SAFE_INTEGER);

//     if (node.dir === dir) {
//         // Same orientation: sizes stack, so max is the sum of each child's max (clamped by parent max list)
//         let total = 0;
//         for (let i = 0; i < n; i++) {
//             const childMax = calMaxSizePx(node.children[i], dir);
//             const effectiveMax = Math.min(childMax, maxList[i]);
//             total += effectiveMax;
//         }
//         return Math.min(total, selfMaxPx);
//     } else {
//         // Perpendicular: container size is shared; limited by the tightest child max
//         let minOfMax = Number.MAX_SAFE_INTEGER;
//         for (let i = 0; i < n; i++) {
//             const childMax = calMaxSizePx(node.children[i], dir);
//             const effectiveMax = Math.min(childMax, maxList[i]);
//             if (effectiveMax < minOfMax) {
//                 minOfMax = effectiveMax;
//             }
//         }
//         return Math.min(minOfMax, selfMaxPx);
//     }
// }


export function enforceMinSize(
    split: SplitNode,
    containerPx: number
): SplitNode {
    if (containerPx <= 0) return split
    const n = split.children.length
    const nextSizes = [...split.sizes]
    let didChange = false
    for (let i = 0; i < n; i++) {
        // Hidden -> skip entirely
        if (split.visible && split.visible[i] === false) {
            nextSizes[i] = 0
            continue
        }
        // Determine effective min in px
        const selfMin = getMinSizePx(split.children[i], split.dir)
        const splitMin = split.minSizesPxAlongDir?.[i] ?? 0
        const collapsedMin = split.collapsed?.[i]
            ? split.collapsedSizesPxAlongDir?.[i] ?? 0
            : 0

        const effectiveMinPx = Math.max(selfMin, splitMin, collapsedMin)

        const currentPx = split.sizes[i] * containerPx

        if (currentPx < effectiveMinPx) {
            const newWeight = effectiveMinPx / containerPx
            if (nextSizes[i] !== newWeight) {
                nextSizes[i] = newWeight
                didChange = true
            }
        }
    }


    if (!didChange) return split
    const total = nextSizes.reduce((a, c) => a + c, 0)
    const sizes = total > 0 ? nextSizes.map(s => s / total) : nextSizes
    return { ...split, sizes }
}

export function enforceMaxSize(
    split: SplitNode,
    containerPx: number
): SplitNode {
    if (containerPx <= 0) return split
    const n = split.children.length
    const nextSizes = [...split.sizes]
    let didChange = false

    for (let i = 0; i < n; i++) {
        // Hidden -> skip entirely
        if (split.visible && split.visible[i] === false) {
            nextSizes[i] = 0
            continue
        }

        const selfMax = getMaxSizePx(split.children[i], split.dir)
        const splitMax = split.maxSizesPxAlongDir?.[i] ?? Number.MAX_SAFE_INTEGER
        const collapsedMax = split.collapsed?.[i]
            ? split.collapsedSizesPxAlongDir?.[i] ?? 0
            : Number.MAX_SAFE_INTEGER

        const effectiveMaxPx = Math.min(selfMax, splitMax, collapsedMax)
        if (!Number.isFinite(effectiveMaxPx) || effectiveMaxPx === Number.MAX_SAFE_INTEGER) {
            continue // no meaningful max
        }

        const currentPx = split.sizes[i] * containerPx

        if (currentPx > effectiveMaxPx) {
            const newWeight = effectiveMaxPx / containerPx
            if (nextSizes[i] !== newWeight) {
                nextSizes[i] = newWeight
                didChange = true
            }
        }
    }

    if (!didChange) return split
    const total = nextSizes.reduce((a, c) => a + c, 0)
    const sizes = total > 0 ? nextSizes.map(s => s / total) : nextSizes
    return { ...split, sizes }
}



export function resizeSplitSizes(
    split: SplitNode, // node to split
    sashIndex: number,  // which sash user dragged (which splitter)
    deltaPx: number, // how long did they drag in pixel
    containerPx: number // how long is the container in pixel
): { splittedNode: SplitNode, appliedDeltaPx: number } {
    // ---- Guards ----


    const ORIGINAL_SPLIT = { splittedNode: split, appliedDeltaPx: 0 }

    // Split must have at least 2 children to resize
    if (split.children.length < 2) {
        return ORIGINAL_SPLIT;
    }

    // container must be positive to convert px -> weight
    if (!Number.isFinite(containerPx) || containerPx <= 0) {
        return ORIGINAL_SPLIT;
    }

    // sash must be between panes
    // sash sits between i and i+1 → max index = children.length - 2
    if (
        !Number.isInteger(sashIndex) ||
        sashIndex < 0 ||
        sashIndex >= split.children.length - 1
    ) {
        return ORIGINAL_SPLIT;
    }

    // sizes must match children
    if (split.sizes.length !== split.children.length) {
        return ORIGINAL_SPLIT;
    }

    // optional: guard minSizesPx length if present
    if (
        split.minSizesPxAlongDir &&
        split.minSizesPxAlongDir.length !== split.children.length
    ) {
        return ORIGINAL_SPLIT;
    }

    // if split is locked → ignore resize
    if (split.locked) {
        return ORIGINAL_SPLIT;
    }


    // 
    const sizes = [...split.sizes];

    const deltaWeight = deltaPx / containerPx // this is dragged amount that user required to resize, however, in some case, this can not be reached
    const p = sashIndex     // previous sash node index
    let f = sashIndex  // following sash node index

    for (let i = p + 1; i < split.children.length; i++) { // search for the nearest visible panel after the current one
        if (split.visible[i]) {
            f = i;
            break;
        }
    }

    const pMinSizePx = Math.max(getMinSizePx(split.children[p], split.dir), split.minSizesPxAlongDir?.[p] ?? 0)
    const fMinSizePx = Math.max(getMinSizePx(split.children[f], split.dir), split.minSizesPxAlongDir?.[f] ?? 0)

    const pMinSizeW = (pMinSizePx) / containerPx // previous node min size, if undefined -> 0
    const fMinSizeW = (fMinSizePx) / containerPx // following node min size, if undefined -> 0

    const minDeltaWeight = (pMinSizeW - sizes[p])// this should be negative
    const maxDeltaWeight = +(sizes[f] - fMinSizeW)// this should be positive

    /**
     * Note: split.sizes[...] is weight, but split.minSizesPx is pixels
     * So to calculate min and max delta in weight, we have to convert min size to pixel by two lines pMinSizeW, fMinSizeW...
     */


    // if (maxDeltaWeight <= minDeltaWeight) { // cannot resize
    //     // console.log(deltaWeight)
    //     return ORIGINAL_SPLIT;
    // }

    // Drag to expand
    if (split.collapsed[p]) {
        const childP = split.children[p]
        const childPMinSize = Math.max(getMinSizePx(childP, split.dir), split.minSizesPxAlongDir?.[p] ?? 0)
        const collapseThreshold = (childPMinSize + split.collapsedSizesPxAlongDir[p]) / 2
        if (deltaPx >= collapseThreshold) {
            return { splittedNode: expandSplit(split, [p]) as SplitNode, appliedDeltaPx: deltaPx }
        }
        return ORIGINAL_SPLIT
    }

    // If the following pane (f) is collapsed, dragging left (negative delta) beyond threshold expands it.
    if (split.collapsed[f]) {
        const childF = split.children[f]
        const childFMinSize = Math.max(getMinSizePx(childF, split.dir), split.minSizesPxAlongDir?.[f] ?? 0)
        const collapseThreshold = (childFMinSize + split.collapsedSizesPxAlongDir[f]) / 2
        if (-deltaPx >= collapseThreshold) {
            return { splittedNode: expandSplit(split, [f]) as SplitNode, appliedDeltaPx: deltaPx }
        }
        return ORIGINAL_SPLIT
    }

    const finalDeltaWeight = Math.max(Math.min(deltaWeight, maxDeltaWeight), minDeltaWeight);
    // Drag to collapse
    if (split.collapsible[p] && !split.collapsed[p] && finalDeltaWeight == 0) {
        const childP = split.children[p]
        const childPMinSize = Math.max(getMinSizePx(childP, split.dir), split.minSizesPxAlongDir?.[p] ?? 0)
        const collapseThreshold = (childPMinSize + split.collapsedSizesPxAlongDir[p]) / 2
        
        if (-deltaPx >= collapseThreshold) {
            return { splittedNode: collapseSplit(split, [p]) as SplitNode, appliedDeltaPx: deltaPx }
        }
        
    } 
    if (split.collapsible[f] && !split.collapsed[f]  && finalDeltaWeight == 0) {
        const childF = split.children[f]
        const childFMinSize = Math.max(getMinSizePx(childF, split.dir), split.minSizesPxAlongDir?.[f] ?? 0)
        const collapseThreshold = (childFMinSize + split.collapsedSizesPxAlongDir[f]) / 2
        if (deltaPx >= collapseThreshold) {
            return { splittedNode: collapseSplit(split, [f]) as SplitNode, appliedDeltaPx: deltaPx }
        }
        
    }


    if (finalDeltaWeight == 0) {
        return ORIGINAL_SPLIT;
    }
    sizes[p] += finalDeltaWeight;
    sizes[f] -= finalDeltaWeight;
    // console.log(sizes)

    return { splittedNode: { ...split, sizes }, appliedDeltaPx: finalDeltaWeight * containerPx };

}


export function applyResize(root: LayoutNode, request: ResizeRequest): { root: LayoutNode, appliedDeltaPx: number } {
    // basic request guard
    if (!request || request.containerPx <= 0) return { root: root, appliedDeltaPx: 0 };
    const { root: nextRoot, appliedDeltaPx } = updateNodeAtPathExtend(
        root,
        request.splitPath,
        // the updater function start
        (node) => {
            if (node.type !== "split") {
                throw new Error("applyResize: splitPath must point to SplitNode");
            }

            const { splittedNode, appliedDeltaPx } = resizeSplitSizes(node, request.sashIndex, request.deltaPx, request.containerPx);

            return { nextNode: splittedNode, appliedDeltaPx }
        });
    // the updater function start


    return { root: nextRoot, appliedDeltaPx }
}
