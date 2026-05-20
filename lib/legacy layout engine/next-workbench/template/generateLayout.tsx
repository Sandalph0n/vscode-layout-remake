'use client';

import { createLayoutInstance, createLeaf, createSplit, LayoutNode } from "@/lib/next-workbench/src";


const VSCODELAYOUT: LayoutNode = createSplit(
	"row",
	[
		createLeaf("activity bar", { locked: true }),
		createLeaf("primary sidebar"),
		createLeaf("main canvas"),
		createLeaf("mid.right"),
	],
	[0, 240, 800, 320],
	{
		minSizesPxAlongDir: [64, 192, 100, 100],
		maxSizesPxAlongDir: [64, Number.MAX_SAFE_INTEGER,Number.MAX_SAFE_INTEGER,Number.MAX_SAFE_INTEGER],
		collapsible: [false, true, false, true],
		collapseReceivers: [[], [2], [], [2]]
	}
)
const VScodeLayoutInstance = createLayoutInstance({ initialLayout: VSCODELAYOUT })
// const VScodeLayoutInstance = createLayoutInstance()

export const LayoutProvider = VScodeLayoutInstance.Provider
export const useLayout = VScodeLayoutInstance.useLayout