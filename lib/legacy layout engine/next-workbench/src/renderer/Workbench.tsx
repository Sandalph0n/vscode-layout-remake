import React, { useRef, useContext, useState, Dispatch, SetStateAction, useLayoutEffect, useEffect, useSyncExternalStore } from 'react'
import type { LayoutNode, LeafNode, NodePath, SplitNode, WorkbenchAppearance } from '../engine/types'
import { getMaxSizePx, getMinSizePx } from '../engine/nodeSizeCache'
import { applyResize, enforceMaxSize, enforceMinSize } from '../engine/resize'
import { isLeafNode, isSplitNode, updateNodeAtPath } from '../engine/treeUtils'
import { getRenderer, getRendererRegistryVersion, subscribeRendererRegistry } from '../register/register'
import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export const DEFAULT_APPEARANCE: WorkbenchAppearance = {
  rootClassName: '',
  splitContainerClassName: 'bg-background',
  paneClassName: '',
  sash: {
    thicknessPx: 1,
    hitAreaPx: 11,
    highlightedThicknessPx: 3,
    className: 'group relative',
    highlightedClassName: '',
    lineClassName: 'bg-border',
    highlightedLineClassName: 'bg-blue-500 ',
  },
}

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}


type DragState = null | {
  splitPath: NodePath
  sashIndex: number
  pointerId: number
  firstOffsetPx: number;
}

// --- Sizing / mounting modes ---
export type WorkbenchModeProps =
  | { fill?: true; fullScreen?: never; containerMode?: never }
  | { fill?: never; fullScreen?: true; containerMode?: never }
  | { fill?: never; fullScreen?: never; containerMode?: true }
  | { fill?: never; fullScreen?: never; containerMode?: never }



function getID(workbenchId: string, type: "split" | "leaf" | "sash", path: NodePath, mode: "outer" | "inner"): string {
  const p = path.join('-')
  return `wb-${workbenchId}-${type}-${p || "root"}${p && ("-" + mode)}`

}

function mergeAppearance(input?: Partial<WorkbenchAppearance>): WorkbenchAppearance {
  return {
    ...DEFAULT_APPEARANCE,
    ...input,
    sash: {
      ...DEFAULT_APPEARANCE.sash,
      ...(input?.sash ?? {}),
    },
  }
}

type WorkbenchInternalCtx = {
  dragRef: React.RefObject<DragState>
  beginDrag: (splitPath: NodePath, sashIndex: number, pointerId: number, firstOffsetPx: number) => void
  stopDrag: () => void
  draggingKey: string | null
  layout: LayoutNode
  setLayout: React.Dispatch<React.SetStateAction<LayoutNode>>
  appearance: WorkbenchAppearance,
  workbenchId: string,
}

const WorkbenchInternalContext = React.createContext<WorkbenchInternalCtx | null>(null)

function useWorkbenchInternal(): WorkbenchInternalCtx {
  const ctx = useContext(WorkbenchInternalContext)
  if (!ctx) throw new Error('WorkbenchInternalContext not found')
  return ctx
}

function flexDir(dir: "row" | "col"): "row" | "column" {
  return dir === "row" ? "row" : "column"
}

function sashKey(splitPath: NodePath, sashIndex: number): string {
  return `${splitPath.join(',')}|${sashIndex}`
}

function Sash({ dir, splitPath, sashIndex, splitRef, locked }: {
  dir: 'row' | 'col'
  splitPath: NodePath
  sashIndex: number
  splitRef: React.RefObject<HTMLDivElement | null>
  locked?: boolean
}) {
  const { dragRef, beginDrag, stopDrag, draggingKey, layout, setLayout, appearance } = useWorkbenchInternal()
  const [hovered, setHovered] = useState(false)

  const sash = appearance.sash ?? DEFAULT_APPEARANCE.sash!
  const thickness = sash.thicknessPx ?? 1
  const hit = sash.hitAreaPx ?? 11
  const hiThickness = sash.highlightedThicknessPx ?? thickness

  // const hiThickness = 9
  // const hiHit = sash.highlightedHitAreaPx ?? hit

  const isRow = dir === 'row'

  const hitOffset = -Math.floor((hit - thickness) / 2)
  // const hiOffset = -Math.floor((hiHit - hiThickness) / 2)


  const hiOffset = (-hiThickness) / 2

  const MAX_Z = Number.MAX_SAFE_INTEGER // ~9e15, không đụng tới
  const isDraggingThisSash = draggingKey === sashKey(splitPath, sashIndex)
  const zIndex = isDraggingThisSash || hovered ? MAX_Z : sashIndex + 1

  return (
    <div
      style={{
        position: 'relative',
        // IMPORTANT: wrapper must not consume space on the split axis
        width: isRow ? 0 : '100%',
        height: isRow ? '100%' : 0,
        flexShrink: 0,
        overflow: 'visible',
        zIndex,
      }}
      className={cn(sash.className, isDraggingThisSash && sash.highlightedClassName)}
    >
      {/* Normal line (always present, does not consume layout space) */}
      <div
        style={{
          position: 'absolute',
          top: isRow ? 0 : (-thickness) / 2,
          left: isRow ? (-thickness) / 2 : 0,
          width: isRow ? thickness : '100%',
          height: isRow ? '100%' : thickness,
        }}
        className={cn(sash.lineClassName)}
      />

      {/* Highlight line (shown on hover and during drag) */}
      <div
        style={{
          position: 'absolute',
          top: isRow ? 0 : hiOffset,
          left: isRow ? hiOffset : 0,
          width: isRow ? hiThickness : '100%',
          height: isRow ? '100%' : hiThickness,
          opacity: isDraggingThisSash ? 1 : undefined,

        }}
        className={cn(
          'pointer-events-none opacity-0',
          !isDraggingThisSash && 'opacity-0 group-hover:opacity-100',

          locked ? "" : sash.highlightedLineClassName,
        )}
      />

      {/* Hit area */}
      <div
        style={{
          position: 'absolute',
          top: isRow ? 0 : hitOffset,
          left: isRow ? hitOffset : 0,
          width: isRow ? hit : '100%',
          height: isRow ? '100%' : hit,
          cursor: locked ? "" : (isRow ? (sash.cursor?.row ?? 'col-resize') : (sash.cursor?.col ?? 'row-resize')),
          touchAction: 'none',
          display: locked ? "none" : "block"
        }}
        className='z-10'

        onPointerDown={(e) => {
          e.preventDefault()
          e.currentTarget.setPointerCapture(e.pointerId)

          const self = e.currentTarget
          const rect = self.getBoundingClientRect()
          // console.log("width: ",rect.width)
          // const sashClickOffset = isRow ? e.clientX - (rect.x + rect.width / 2) : e.clientY - (rect.y + rect.height / 2)
          const sashClickOffset = isRow ? e.clientX - rect.x : e.clientY - rect.y

          // console.log(sashClickOffset)
          beginDrag(splitPath, sashIndex, e.pointerId, sashClickOffset)
        }}
        onPointerUp={(e) => {
          const drag = dragRef.current
          if (!drag) return
          if (e.pointerId !== drag.pointerId) return
          stopDrag()
          e.currentTarget.releasePointerCapture(e.pointerId)
        }}
        onPointerEnter={() => setHovered(true)}
        onPointerLeave={() => setHovered(false)}
        onLostPointerCapture={(e) => {
          const drag = dragRef.current
          if (!drag) return
          if (e.pointerId !== drag.pointerId) return
          stopDrag()
        }}
        onPointerMove={(e) => {
          // ================================================================
          const drag = dragRef.current
          if (!drag) return
          if (e.pointerId !== drag.pointerId) return
          const nt = splitRef.current
          if (!nt) return
          const rect = nt.getBoundingClientRect()
          if (!rect) return
          const containerPx = isRow ? rect.width : rect.height
          if (containerPx <= 0) return
          // This is the position of the current cursor
          // We need to calculate the expected position of the sash pos, base on the offset
          const currentClientPox = isRow ? e.clientX : e.clientY
          const expectedSashPos = currentClientPox - drag.firstOffsetPx
          const currentSashRect = e.currentTarget.getBoundingClientRect()
          const currentSashPos = isRow ? currentSashRect.x : currentSashRect.y
          const { root } = applyResize(layout, {
            splitPath: drag.splitPath,
            sashIndex: drag.sashIndex,
            deltaPx: expectedSashPos - currentSashPos,
            containerPx
          })
          if (root !== layout) {
            setLayout(root);
          }
          // ================================================================
        }}
      />
    </div>
  )
}


function RenderSplitNode({ node, path }: { node: SplitNode; path: NodePath }): React.ReactNode {
  const { setLayout, appearance, workbenchId } = useWorkbenchInternal()
  const splitRef = useRef<HTMLDivElement>(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    const current = splitRef.current
    if (!current){
      return;
    }
    const observer = new ResizeObserver(() => {
      setLayout(prevRoot => {
        const currentElement = splitRef.current
        if (!currentElement) {
          return prevRoot
        }
        const isRow = node.dir === 'row'
        const rect = currentElement.getBoundingClientRect()
        const containerPx = isRow ? rect.width : rect.height
        const newNode = updateNodeAtPath(prevRoot, path, (n) => enforceMaxSize(enforceMinSize(n as SplitNode, containerPx), containerPx)) as SplitNode
        return newNode
      })
    })
    observer.observe(current)
    return () => observer.disconnect();
  }, []) // eslint-disable-line

  useLayoutEffect(() => {
    if (!splitRef.current) {
      return;
    }
    const isRow = node.dir === 'row'
    const rect = splitRef.current.getBoundingClientRect()
    const containerPx = isRow ? rect.width : rect.height
    setLayout(prevRoot => (updateNodeAtPath(prevRoot, path, (n) => enforceMaxSize(enforceMinSize(n as SplitNode, containerPx), containerPx)) as SplitNode  ))
    setReady(true)   // eslint-disable-line
  }, []) // eslint-disable-line

  const innerElementID = getID(workbenchId, "split", path, "inner")

  return (
    <div
      id={innerElementID}
      ref={splitRef}
      style={{
        display: 'flex',
        flexDirection: flexDir(node.dir),
        width: '100%',
        height: '100%',
        minWidth: 0,
        minHeight: 0,
        overflow: 'hidden',
        flexShrink: 0,
        // quan trọng:
        visibility: ready ? 'visible' : 'hidden',
        pointerEvents: ready ? 'auto' : 'none'
      }}
      className={cn(appearance.splitContainerClassName)}
    >
      {node.children.map((child, index) => {
        const childPath = [...path, index]
        const outerElementID = getID(workbenchId, "split", [...path, index], "outer")


        // const  splitRefRect = splitRef.current?.getBoundingClientRect()
        const normalFlex = (node: SplitNode, index: number) => {
          return (!node.collapsed[index]) && node.visible[index]
        }


        return (
          <React.Fragment key={'node ' + childPath.join('-')}>
            {/* CHILD PANEL */}
            {(() => {

              const i = getID(workbenchId, "split", path, "inner")
              if (typeof document === "undefined") {
                return null
              }
              const rect = document.getElementById(i)?.getBoundingClientRect()
              const isRow = node.dir === "row"
              const containerPx = (isRow ? rect?.width : rect?.height) ?? 0

              // console.log(document.getElementById(i)?.getBoundingClientRect())

              const maxSInt = Number.MAX_SAFE_INTEGER
              const minRow = Math.max(getMinSizePx(child, node.dir), node.minSizesPxAlongDir?.[index] ?? 0)
              const minCol = Math.max(getMinSizePx(child, node.dir), node.minSizesPxAlongDir?.[index] ?? 0)
              const maxRow = Math.min(getMaxSizePx(child, node.dir), node.maxSizesPxAlongDir?.[index] ?? maxSInt)
              const maxCol = Math.min(getMaxSizePx(child, node.dir), node.maxSizesPxAlongDir?.[index] ?? maxSInt)
              // console.log(node.sizes)

              return (
                <div
                  id={outerElementID}
                  style={{
                    flexGrow: node.sizes[index],
                    flexBasis: 0,
                    minWidth: (normalFlex(node, index) ? (isRow ? minRow : 0) : 0),
                    minHeight: (normalFlex(node, index) ? (!isRow ? minCol : 0) : 0),
                    maxWidth: Math.min(normalFlex(node, index) ? (isRow ? maxRow : maxSInt) : maxSInt, isRow ? ((node.sizes[index]! * containerPx) || maxSInt) : maxSInt),
                    maxHeight: Math.min(normalFlex(node, index) ? (!isRow ? maxCol : maxSInt) : maxSInt, !isRow ? ((node.sizes[index]! * containerPx) || maxSInt) : maxSInt),
                    // minWidth: 0,
                    // minHeight: 0,
                    overflow: 'hidden',
                  }}
                  className={cn(appearance.paneClassName)}
                >
                  <RenderNode node={child} path={childPath} />
                </div>
              )
            })()}

            {/* SASH SEPARATE THEM */}
            {((index < node.children.length - 1) && node.visible[index]) && (
              <Sash
                dir={node.dir}
                splitPath={path}
                sashIndex={index}

                splitRef={splitRef}
                locked={node.locked || node.children[index]?.locked || node.children[index + 1]?.locked}
              />
            )}

          </React.Fragment>
        )
      })}
    </div>
  )

}

function RenderNode({ node, path }: { node: LayoutNode; path: NodePath }): React.ReactNode {
  // const splitRef = useRef<HTMLDivElement>(null)

  if (isLeafNode(node)) {
    return <RegisteredLeafRenderer node={node} path={path} />
  }


  if (isSplitNode(node)) {
    return (
      <RenderSplitNode node={node} path={path} />
    );
  }

  throw Error('renderNode: unexpected node type')
}

function RegisteredLeafRenderer({ node, path }: { node: LeafNode; path: NodePath }) {
  useSyncExternalStore(
    subscribeRendererRegistry,
    getRendererRegistryVersion,
    getRendererRegistryVersion
  )

  const Renderer = getRenderer(node.viewId)

  return (
    <div className="h-full w-full overflow-hidden min-h-0 min-w-0">
      {Renderer ? (
        React.createElement(Renderer, { nodeId: node.id, path, viewId: node.viewId })
      ) : (
        <>
          <div className="text-xs opacity-70 p-2">{node.viewId}</div>
          <div className="p-2">...</div>
        </>
      )}
    </div>
  )
}

const Workbench = (
  {
    layout,
    setLayout,
    workbenchId,
    appearance,
    className,
    fill,
    fullScreen,
    containerMode,
  }: {
    layout: LayoutNode
    setLayout: Dispatch<SetStateAction<LayoutNode>>
    workbenchId: string
    appearance?: Partial<WorkbenchAppearance>
    className?: string
  } & WorkbenchModeProps
) => {


  const dragRef = useRef<DragState>(null)
  const [draggingKey, setDraggingKey] = useState<string | null>(null)

  function beginDrag(splitPath: NodePath, sashIndex: number, pointerId: number, firstOffsetPx: number) {
    dragRef.current = { splitPath, sashIndex, pointerId, firstOffsetPx }
    setDraggingKey(sashKey(splitPath, sashIndex))
  }

  function stopDrag() {
    dragRef.current = null
    setDraggingKey(null)
  }

  const mergedAppearance = mergeAppearance(appearance)

  const enabledModes = [fill, fullScreen, containerMode].filter(Boolean).length
  if (enabledModes > 1) {
    throw new Error(
      "[workbench-layout] Only one of {fill, fullScreen, containerMode} can be enabled at a time."
    )
  }

  return (
    <WorkbenchInternalContext.Provider value={{ dragRef, beginDrag, stopDrag, draggingKey, layout, setLayout, appearance: mergedAppearance, workbenchId }}>
      <div
        className={cn(
          // Base: behave well in flex/grid containers
          "min-h-0 min-w-0 overflow-hidden",
          // Mode: fill remaining space in a flex parent
          fill && "flex-1 w-full h-full",
          // Mode: anchor to viewport (independent of parent constraints)
          fullScreen && "fixed inset-0 w-dvw h-dvh",
          // Mode: embed in a parent container; fill parent box without assuming flex
          containerMode && "w-full h-full",
          // Default (no mode specified): preserve current behaviour
          !fill && !fullScreen && !containerMode && "flex-1",
          className
        )}
      >
        <RenderNode node={layout} path={[]} />
      </div>
    </WorkbenchInternalContext.Provider>
  )
}

export { Workbench }
