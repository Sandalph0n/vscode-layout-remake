import { getNodeAtPath, isLeafNode, updateNodeAtPath } from "./treeUtils";
import { LayoutNode, NodePath, SplitNode } from "./types";

function normalizeAllSizes(sizes: number[]): number[] {
    const total = sizes.reduce((a, c) => a + c, 0)
    if (total <= 0) return sizes
    return sizes.map((s) => s / total)
}


export function collapseSplit(root: LayoutNode, nodePath: NodePath): LayoutNode {

    if (isLeafNode(root)) {
        throw new Error("collapseSplit: cannot collapse under a leaf root")
    }
    if (nodePath.length === 0) {
        throw new Error("collapseSplit: path's length = 0, cannot collapse root")
    }

    const parentPath = nodePath.slice(0, -1)
    const collapseIndex = nodePath[nodePath.length - 1]
    const parentSplit = getNodeAtPath(root, parentPath)

    if (collapseIndex === undefined) {
        throw new Error(
            `collapseSplit: cannot collapse item (missing index) at ${parentPath.join("->") || "root"}`
        )
    }

    if (isLeafNode(parentSplit)) {
        throw new Error("collapseSplit: can only control collapsing on a split node")
    }
    if (!(0 <= collapseIndex && collapseIndex < parentSplit.children.length)) {
        throw new Error(`collapseSplit: split index out of range: ${collapseIndex} out of [0: ${parentSplit.children.length}], check nodePath`)
    }

    if (parentSplit.collapsible?.[collapseIndex] === false) {
        throw new Error(
            `collapseSplit: cannot collapse item index: ${collapseIndex}, at ${parentPath.join("->") || "root"}`
        )
    }
        
        // No-op if already collapsed
    if (parentSplit.collapsed?.[collapseIndex]) {
        return root
    }

    return updateNodeAtPath(root, parentPath, (split) => {
        if (isLeafNode(split)) return split

        const n = split.children.length
        const nextSizes = [...split.sizes] 
        const nextCollapsed = [...(split.collapsed ?? Array(n).fill(false))]
        const nextRestoreSizes = [...(split.restoreSizes ?? Array(n).fill(0))]
        const nextVisible = [...(split.visible ?? Array(n).fill(true))]
        const receiversConfig = split.collapseReceivers?.[collapseIndex]

        // Save current size for restoring later, then collapse to the fixed collapsed size.
        nextRestoreSizes[collapseIndex] = nextSizes[collapseIndex] ?? 0
        const collapsedWeight = split.collapsedSizesPxAlongDir?.[collapseIndex] ?? 0
        nextSizes[collapseIndex] = collapsedWeight
        nextCollapsed[collapseIndex] = true
        // Collapsed strip should remain visible.
        // nextVisible[collapseIndex] = true

        // Determine receivers
        let receivers: number[] | undefined = receiversConfig
        receivers = receivers?.filter(
            (idx) =>
                idx !== collapseIndex &&
                idx >= 0 &&
                idx < n &&
                nextVisible[idx] !== false &&
                !nextCollapsed[idx]
        )
        if (!receivers || receivers.length === 0) {
            receivers = []
            for (let i = 0; i < n; i++) {
                if (i === collapseIndex) continue
                if (nextVisible[i] === false) continue
                if (nextCollapsed[i]) continue
                receivers.push(i)
            }
        }

        // redistribute freed weight to receivers
        const freed = Math.max(0, nextRestoreSizes[collapseIndex] - collapsedWeight)
        if (freed > 0 && receivers.length > 0) {
            const sumRecv = receivers.reduce((a, i) => a + (nextSizes[i] ?? 0), 0)
            if (sumRecv > 0) {
                for (const i of receivers) {
                    nextSizes[i] = (nextSizes[i] ?? 0) + freed * ((nextSizes[i] ?? 0) / sumRecv)
                }
            } else {
                const even = freed / receivers.length
                for (const i of receivers) {
                    nextSizes[i] = (nextSizes[i] ?? 0) + even
                }
            }
        }

        const normalizedSizes = normalizeAllSizes(nextSizes)
        return {
            ...split,
            sizes: normalizedSizes,
            collapsed: nextCollapsed,
            restoreSizes: nextRestoreSizes,
            visible: nextVisible,
        }
    })
}

export function expandSplit(root: LayoutNode, nodePath: NodePath, keepCurrentVisibility?: boolean): LayoutNode {
    if (isLeafNode(root)) {
        throw new Error("expandSplit: cannot expand under a leaf root")
    }
    if (nodePath.length === 0) {
        throw new Error("expandSplit: path's length = 0, cannot expand root")
    }

    const parentPath = nodePath.slice(0, -1)
    const expandIndex = nodePath[nodePath.length - 1] ?? -1
    const parentSplit = getNodeAtPath(root, parentPath)

    if (isLeafNode(parentSplit)) {
        throw new Error("expandSplit: can only control collapsing on a split node")
    }
    if (!(0 <= expandIndex && expandIndex < parentSplit.children.length)) {
        throw new Error(`expandSplit: split index out of range: ${expandIndex} out of [0: ${parentSplit.children.length}], check nodePath`)
    }

    // No-op if already expanded
    if (!parentSplit.collapsed?.[expandIndex]) {
        return root
    }

    return updateNodeAtPath(root, parentPath, (split) => {
        if (isLeafNode(split)) return split

        const n = split.children.length
        const nextSizes = [...split.sizes]
        const nextCollapsed = [...(split.collapsed ?? Array(n).fill(false))]
        const nextVisible = [...(split.visible ?? Array(n).fill(true))]
        const receiversConfig = split.collapseReceivers?.[expandIndex]

        const currentSize = nextSizes[expandIndex]
        const restored = split.restoreSizes?.[expandIndex]
        if (typeof restored === "number" && restored > 0) {
            nextSizes[expandIndex] = restored
        }

        nextCollapsed[expandIndex] = false

        // If not choosing to keep current visibility, auto set to true when expand
        if (!keepCurrentVisibility) {
            nextVisible[expandIndex] = true
        }

        // Prefer to take back space from the same receivers used when collapsing
        const donors = receiversConfig && receiversConfig.length
            ? receiversConfig.filter(
                (idx) =>
                    idx !== expandIndex &&
                    idx >= 0 &&
                    idx < n &&
                    nextVisible[idx] !== false &&
                    !nextCollapsed[idx]
            )
            : []

        // How much we just added back when expanding
        const delta = Math.max(0, nextSizes[expandIndex]! - currentSize!)

        if (delta > 0 && donors.length > 0) {
            const donorSum = donors.reduce((a, idx) => a + nextSizes[idx]!, 0)
            if (donorSum > 0) {
                for (const idx of donors) {
                    const take = delta * (nextSizes[idx]! / donorSum)
                    nextSizes[idx] = Math.max(0, nextSizes[idx]! - take)
                }
            }
        }

        const normalizedSizes = normalizeAllSizes(nextSizes)

        return {
            ...split,
            sizes: normalizedSizes,
            collapsed: nextCollapsed,
            visible: nextVisible,
        }
    })
}



export function toggleCollapseSplit(root: LayoutNode, nodePath: NodePath): LayoutNode {
    if (isLeafNode(root)) {
        throw new Error("toggleCollapseSplit: cannot collapse root")
    }

    if (nodePath.length === 0) {
        throw new Error("toggleCollapseSplit: path's length = 0, cannot collapse root")
    }
    const parentSplit = getNodeAtPath(root, nodePath.slice(0, -1))
    const collapseIndex = nodePath[nodePath.length - 1];
    if (isLeafNode(parentSplit)) {
        throw new Error("toggleCollapseSplit: can only control collapsing on a split node")
    }
    if (!(0 <= collapseIndex! && collapseIndex! < parentSplit.children.length)) {
        throw new Error(`toggleCollapseSplit: split index out of range: ${collapseIndex} out of [0: ${parentSplit.children.length}], check nodePath`)
    }
    
    return parentSplit.collapsed?.[collapseIndex!]
        ? expandSplit(root, nodePath)
        : collapseSplit(root, nodePath)
}


// --- Visibility controls (hide/show/toggle) ---
// Note: these functions operate on the *parent* split of `nodePath`.
// `nodePath[-1]` is the target child index, and `nodePath.slice(0, -1)` is the parent split path.

export function hideSplit(root: LayoutNode, nodePath: NodePath): LayoutNode {
    if (isLeafNode(root)) {
        throw new Error("hideSplit: cannot hide under a leaf root")
    }
    if (nodePath.length === 0) {
        throw new Error("hideSplit: path's length = 0, cannot hide root")
    }

    const parentPath = nodePath.slice(0, -1)
    const hideIndex = nodePath[nodePath.length - 1]
    const parentSplit = getNodeAtPath(root, parentPath)

    if (isLeafNode(parentSplit)) {
        throw new Error("hideSplit: can only control visibility on a split node")
    }
    if (!(0 <= hideIndex! && hideIndex! < parentSplit.children.length)) {
        throw new Error(`hideSplit: split index out of range: ${hideIndex} out of [0: ${parentSplit.children.length}], check nodePath`)
    }

    // No-op if already hidden
    if (parentSplit.visible?.[hideIndex!] === false) {
        return root
    }

    return updateNodeAtPath(root, parentPath, (split) => {
        if (isLeafNode(split)) return split
        const nextVisible = [...(split.visible ?? Array(split.children.length).fill(true))]
        const nextSizes = [...split.sizes]

        nextVisible[hideIndex!] = false
        // Hidden means it should not consume space.
        nextSizes[hideIndex!] = 0

        return { ...split, visible: nextVisible, sizes: normalizeAllSizes(nextSizes) }
    })
}

export function showSplit(root: LayoutNode, nodePath: NodePath): LayoutNode {
    if (isLeafNode(root)) {
        throw new Error("showSplit: cannot show under a leaf root")
    }
    if (nodePath.length === 0) {
        throw new Error("showSplit: path's length = 0, cannot show root")
    }

    const parentPath = nodePath.slice(0, -1)
    const showIndex = nodePath[nodePath.length - 1]
    const parentSplit = getNodeAtPath(root, parentPath)

    if (isLeafNode(parentSplit)) {
        throw new Error("showSplit: can only control visibility on a split node")
    }
    if (!(0 <= showIndex! && showIndex! < parentSplit.children.length)) {
        throw new Error(`showSplit: split index out of range: ${showIndex!} out of [0: ${parentSplit.children.length}], check nodePath`)
    }

    // No-op if already visible (or visible array not present)
    if (parentSplit.visible?.[showIndex!] !== false) {
        return root
    }

    return updateNodeAtPath(root, parentPath, (split) => {
        if (isLeafNode(split)) return split
        const nextVisible = [...(split.visible ?? Array(split.children.length).fill(true))]
        const nextSizes = [...split.sizes]

        nextVisible[showIndex!] = true
        // When showing, restore the previous size if available; otherwise keep current (often 0)
        const restored = split.restoreSizes?.[showIndex!]
        if (typeof restored === "number" && restored > 0) {
            nextSizes[showIndex!] = restored
        }

        return { ...split, visible: nextVisible, sizes: normalizeAllSizes(nextSizes) }
    })
}

export function toggleVisibleSplit(root: LayoutNode, nodePath: NodePath): LayoutNode {
    if (isLeafNode(root)) {
        throw new Error("toggleVisibleSplit: cannot toggle under a leaf root")
    }
    if (nodePath.length === 0) {
        throw new Error("toggleVisibleSplit: path's length = 0, cannot toggle root")
    }

    const parentPath = nodePath.slice(0, -1)
    const idx = nodePath[nodePath.length - 1]
    const parentSplit = getNodeAtPath(root, parentPath)


    if (isLeafNode(parentSplit)) {
        throw new Error("toggleVisibleSplit: can only control visibility on a split node")
    }
    if (idx === undefined) {
        throw new Error(
            `toggleVisibleSplit: cannot toggle visible item (missing index) at ${parentPath.join("->") || "root"}`
        )
    }
    if (!(0 <= idx && idx < parentSplit.children.length)) {
        throw new Error(`toggleVisibleSplit: split index out of range: ${idx} out of [0: ${parentSplit.children.length}], check nodePath`)
    }

    const isVisible = parentSplit.visible?.[idx] !== false
    return isVisible ? hideSplit(root, nodePath) : showSplit(root, nodePath)
}
