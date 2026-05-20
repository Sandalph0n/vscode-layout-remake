import type { LayoutNode, NodePath, LeafNode, SplitNode } from "./types";

/**
 * Type guard to check if a LayoutNode is a SplitNode.
 * Useful for narrowing types before accessing `children`, `sizes`, etc.
 *
 * @param node - Any LayoutNode
 * @returns True if node is a SplitNode
 */
export function isSplitNode(node: LayoutNode): node is SplitNode {
    return node.type === "split";
}

/**
 * Type guard to check if a LayoutNode is a LeafNode.
 *
 * @param node - Any LayoutNode
 * @returns True if node is a LeafNode
 */
export function isLeafNode(node: LayoutNode): node is LeafNode {
    return node.type === "leaf";
}

/**
 * Deep clone a LayoutNode.
 *
 * This function is used when a full deep copy of a subtree is required.
 * It preserves node identity (ids) while ensuring immutability.
 *
 * NOTE: `state` is shallow‑cloned intentionally because it belongs to the
 * UI/app layer and is treated as opaque data by the layout engine.
 *
 * @param node - Node to clone
 * @returns A deep cloned node
 */
export function cloneNode(node: LeafNode): LeafNode;
export function cloneNode(node: SplitNode): SplitNode;
export function cloneNode(node: LayoutNode): LayoutNode;
export function cloneNode(node: LayoutNode): LayoutNode {
    if (!node) {
        throw Error("cloneNode: node is " + typeof node);
    }
    if (isLeafNode(node)) {
        const newNode: LeafNode = {
            ...node,
            state: node.state ? { ...node.state } : undefined
        }
        return newNode
    }
    else if (isSplitNode(node)) {
        const newNode: SplitNode = {
            ...node,
            sizes: [...node.sizes],
            minSizesPxAlongDir: [...node.minSizesPxAlongDir],
            children: node.children.map(node => cloneNode(node))
        }
        return newNode;
    }
    throw Error("cloneNode: what node is this ?")
}

/**
 * Clone only the nodes along a given path (structural sharing).
 *
 * This is the core optimization used for immutable tree updates.
 * Only the ancestors along the path are cloned while all other
 * branches retain their original references.
 *
 * This makes updates O(depth) instead of O(tree size).
 *
 * @param node - Root node to start cloning from
 * @param path - Path to the target node
 * @returns A new root with cloned ancestors along the path
 */
export function clonePathNode(node: LayoutNode, path: NodePath): LayoutNode {
    if (!node) {
        throw Error("cloneNode: node is " + typeof node);
    }
    if (path.length === 0) {
        return cloneNode(node);
    }
    if (!isSplitNode(node)) {
        throw Error("clonePathNode: traverse attempt on a leaf root")
    }
    const idx = path[0];
    if (idx < 0 || idx >= node.children.length) {
        throw new Error("clonePathNode: index out of range");
    }
    const newNode: SplitNode = {
        ...node,
        children: node.children.map((n, i) => {
            if (i === idx) {
                return clonePathNode(node.children[i], path.slice(1))
            }
            return n;
        })
    }
    return newNode;
}

/**
 * Retrieve a node at a given path.
 *
 * @param root - Root of the layout tree
 * @param path - Path describing how to reach the node
 * @returns The node located at the provided path
 * @throws If path is invalid or traverses through a leaf
 */
export function getNodeAtPath(root: LayoutNode, path: NodePath): LayoutNode {
    if (!root) {
        throw new Error("getNodeAtPath: root is " + typeof root);
    }
    if (path.length === 0) {
        return root;
    }
    let cur: LayoutNode = root;
    for (let i = 0; i < path.length; i++) {
        if (!isSplitNode(cur)) {
            throw new Error(
                `Invalid path: encountered leaf at depth ${i} before path ended`
            );
        }
        const idx = path[i];
        if (idx < 0 || idx >= cur.children.length) {
            throw new Error(
                `Invalid path: index ${idx} out of range at depth ${i}`
            );
        }
        cur = cur.children[idx];
    }
    return cur;
}

/**
 * Replace a node at a given path with a new node.
 *
 * Uses structural sharing to clone only the ancestors of the replaced node.
 *
 * @param root - Root of the layout tree
 * @param path - Path of node to replace
 * @param nextNode - Replacement node
 * @returns New root with the node replaced
 */
export function replaceNodeAtPath(root: LayoutNode, path: NodePath, nextNode: LayoutNode): LayoutNode {
    if (path.length === 0) {
        return nextNode;
    }

    if (isLeafNode(root)) {
        throw new Error("replaceNodeAtPath: traverse attempt on a leaf root");
    }
    const parentPath = path.slice(0, -1);
    const lastIdx = path[path.length - 1];
    const rootCloned = clonePathNode(root, parentPath);
    const parent = getNodeAtPath(rootCloned, parentPath);
    if (!isSplitNode(parent)) {
        throw new Error("replaceNodeAtPath: cannot replace child of a leaf");
    }
    if (lastIdx < 0 || lastIdx >= parent.children.length) {
        throw new Error("replaceNodeAtPath: index out of range");
    }

    parent.children[lastIdx] = nextNode;
    return rootCloned;
}

/**
 * Update a node at a given path using a transformation function.
 *
 * This is a convenience wrapper combining:
 * 1. getNodeAtPath
 * 2. updater function
 * 3. replaceNodeAtPath
 *
 * @typeParam T - Expected node type (LeafNode or SplitNode)
 * @typeParam A - Additional argument tuple passed to updater
 *
 * @param root - Root layout tree
 * @param path - Path of node to update
 * @param updater - Function transforming old node into new node
 * @param args - Additional arguments forwarded to updater
 * @returns New root with updated node
 */
export function updateNodeAtPath<T extends LayoutNode, A extends unknown[]>(
    root: LayoutNode,
    path: NodePath,
    updater: (prevNode: T, ...args: A) => T,
    ...args: A
): LayoutNode {
    const prevNode = getNodeAtPath(root, path) as T;
    const nextNode = updater(prevNode, ...args);
    return replaceNodeAtPath(root, path, nextNode);
}

export function updateNodeAtPathExtend<
    T extends LayoutNode,
    A extends unknown[],
    R extends object = object   // phần extra
>(
    root: LayoutNode,
    path: NodePath,
    // 
    updater: (prevNode: T, ...args: A) => { nextNode: T } & R ,
    // 
    ...args: A
): { root: LayoutNode } & R {
    const prevNode = getNodeAtPath(root, path) as T;
    const result = updater(prevNode, ...args);
    const {nextNode, ...rest } = result;
    const newRoot = replaceNodeAtPath(root, path, nextNode);

    return { root: newRoot, ...(rest as R) };
}
