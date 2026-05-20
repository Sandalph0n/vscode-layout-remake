

import type { LayoutNode } from "./types";
import { createLeaf, createSplit } from "./createNode";



export const initialLayout: LayoutNode = createSplit(
    "row",
    [

        createLeaf("activity bar", { locked: true }),
        createLeaf("file explorer"),
        createLeaf("main editor"),

        // createLeaf("mid.main"),
        createLeaf("mid.right"),
    ],

    [0, 240, 800, 320],          // thay cho [0,0,60,20]

    {
        minSizesPxAlongDir: [64, 192, 100, 100],

    }
)


