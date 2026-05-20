import type { Direction, LayoutNode, LeafNode, selfMinSize, SplitNode } from "./types";

export function generateNodeId(): string {
    if (
        typeof globalThis.crypto !== "undefined" &&
        typeof globalThis.crypto.randomUUID === "function"
    ) {
        return globalThis.crypto.randomUUID();
    }
    // fallback
    return "node-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2);
}

export function normalizeSizes(count: number, sizes?: number[]): number[] {
    let res: number[] = []
    if (count < 1) {
        throw Error("count should be greater than 0")
    }
    if (!sizes) {
        res = Array.from({ length: count }).map(() => (1 / count))
    }
    else {
        if (count != sizes.length) {
            throw Error("count and sizes's length does not match!")
        }
        if (sizes.some(s => !Number.isFinite(s))) {
            throw Error("sizes contains non-finite number")
        }
        if (sizes.some((item) => (item < 0))) {
            throw Error("layout size cannot contain negative number")
        }

        const sum = sizes.reduce((p, c) => (p + c), 0)
        if (sum <= 0) { // Sum is 0 or smaller, handle [0,0, ....]
            return Array.from({ length: count }).map(() => (1 / count));
        }
        for (let index = 0; index < sizes.length; index++) {
            res.push((sizes[index] ?? 0) / sum)
        }
    }
    return res;
}

export function createLeaf(
    viewId: string,
    options?: {
        id?: string;
        state?: Record<string, unknown>;
        selfMinPx?: selfMinSize;
        locked: boolean
    }
): LeafNode {
    const res: LeafNode = {
        type: "leaf",
        viewId: viewId,
        id: options?.id || generateNodeId(),
        state: options?.state,
        selfMinPx: options?.selfMinPx,
        locked: options?.locked
    }

    return res;
}

export function createSplit(
    dir: Direction,
    children: LayoutNode[],
    sizes?: number[],
    options?: {
        id?: string;
        minSizesPxAlongDir?: number[];
        collapsedSizesPxAlongDir?: number[];
        maxSizesPxAlongDir?: number[];
        locked?: boolean;
        collapsed?: boolean[];
        collapsible?: boolean[];
        visible?: boolean[];
        collapseReceivers?: number[][];
    }
): SplitNode {
    if (children.length < 1) {
        throw new Error("createSplit: Split node must have at least 1 children");
    }

    const normalizedSizes = normalizeSizes(children.length, sizes);



    const minSizesPxAlongDir = options?.minSizesPxAlongDir ?? Array(children.length).fill(0);
    if (minSizesPxAlongDir !== undefined) {
        if (minSizesPxAlongDir.length !== children.length) {
            throw new Error("createSplit: minSizesPx length must match children length");
        }
        if (minSizesPxAlongDir.some((n) => !Number.isFinite(n))) {
            throw new Error("createSplit: minSizesPx contains non-finite number");
        }
        if (minSizesPxAlongDir.some((n) => n < 0)) {
            throw new Error("createSplit: minSizesPx cannot contain negative number");
        }
    }
    
    const maxSizesPxAlongDir = options?.maxSizesPxAlongDir ?? Array(children.length).fill(Number.MAX_SAFE_INTEGER);
    if (maxSizesPxAlongDir !== undefined) {
        if (maxSizesPxAlongDir.length !== children.length) {
            throw new Error("createSplit: minSizesPx length must match children length");
        }
        if (maxSizesPxAlongDir.some((n) => !Number.isFinite(n))) {
            throw new Error("createSplit: minSizesPx contains non-finite number");
        }
        if (maxSizesPxAlongDir.some((n) => n < 0)) {
            throw new Error("createSplit: minSizesPx cannot contain negative number");
        }
    }

    
    if (maxSizesPxAlongDir.some((n,i) => (n < minSizesPxAlongDir[i]))){
        throw new Error("createSplit: max size cannot be smaller than minsize");
    }



    const collapsed = options?.collapsed ?? Array(children.length).fill(false)
    const collapsible = options?.collapsible ?? Array(children.length).fill(false)
    const visible = options?.visible ?? Array(children.length).fill(true)
    const collapsedSizesPxAlongDir = options?.collapsedSizesPxAlongDir ?? Array(children.length).fill(0)
    const restoreSizes = Array(children.length).fill(0)
    const collapseReceivers = options?.collapseReceivers
    if (collapseReceivers !== undefined) {
        if (collapseReceivers.length !== children.length) {
            throw new Error("createSplit: collapseReceivers length must match children length");
        }
    }


    return {
        type: "split",
        id: options?.id || generateNodeId(),
        dir,
        children,
        sizes: normalizedSizes,
        minSizesPxAlongDir,
        maxSizesPxAlongDir,
        collapsed,
        collapsible,
        visible,
        locked: options?.locked,
        collapsedSizesPxAlongDir,
        restoreSizes,
        collapseReceivers
    };
}
