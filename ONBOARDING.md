# VS Code Layout Engine — Context for Claude

## What this project is

A **VS Code-style layout engine** built as a React component library (shadcn-style — lives in `lib/`, user owns the code). Designed for an Electron 40+ desktop app using Next.js 16 + React 19 + TypeScript.

The engine is **complete and working**. It has been debugged and battle-tested via the demo at `app/workbench-demo/`.

---

## Architecture (5 layers, bottom-up)

```
SplitView → GridView/Grid → SerializableGrid → Parts → WorkbenchComponent (React)
```

| Layer | Location | Responsibility |
|---|---|---|
| SplitView | `lib/vscode-layout-remake/splitview/` | 1D resizable pane container, snap-to-collapse, sash drag |
| Grid / GridView | `lib/vscode-layout-remake/grid/` | 2D tree of SplitViews, direction-based API |
| SerializableGrid | `lib/vscode-layout-remake/grid/serializableGrid.ts` | Extends Grid with `serialize()` / `deserialize()` |
| Parts configs | `lib/vscode-layout-remake/parts/` | Size constraints for each workbench area |
| Workbench (React) | `lib/vscode-layout-remake/react/workbench/WorkbenchComponent.tsx` | Wires everything into a React component |

There is also `PaneCompositeComponent` (`lib/vscode-layout-remake/react/pane/`) — collapsible pane sections inside the sidebar.

---

## WorkbenchComponent API

```tsx
<WorkbenchComponent
  ref={wbRef}                          // WorkbenchHandle
  activityBar={<ActivityBar />}
  sidebar={<PaneCompositeComponent panes={PANES} />}
  editor={<Editor />}
  panel={<Panel />}
  secondarySidebar={<SecondarySidebar />}
  statusBar={<StatusBar />}

  // Layout restore (from serialize())
  initialLayout={parsedJson}           // ISerializedGrid | undefined

  // Defaults (ignored when initialLayout is provided)
  defaultSidebarWidth={240}
  defaultPanelHeight={200}
  defaultSecondarySidebarWidth={220}
  defaultSecondarySidebarVisible={false}

  sashConfig={{ hitArea: 8, visualSize: 1, hoverVisualSize: 3,
                color: '#3c3c3c', hoverColor: '#0078d4' }}
/>
```

### WorkbenchHandle (via ref)
```ts
interface WorkbenchHandle {
  toggleSidebar(): void
  togglePanel(): void
  toggleSecondarySidebar(): void
  serialize(): ISerializedGrid   // full layout snapshot as plain JSON
}
```

### Layout persistence pattern
```ts
// Load on mount (must use useEffect + setTimeout to avoid SSR issues)
useEffect(() => {
  const id = window.setTimeout(() => {
    const saved = localStorage.getItem(STORAGE_KEY)
    let parsed: ISerializedGrid | undefined
    try { if (saved) parsed = JSON.parse(saved) } catch {}
    setInitialLayout(parsed)
    setReady(true)
  })
  return () => window.clearTimeout(id)
}, [])

// Save on unload
useEffect(() => {
  function handleUnload() {
    const json = wbRef.current?.serialize()
    if (json) localStorage.setItem(STORAGE_KEY, JSON.stringify(json))
  }
  window.addEventListener('beforeunload', handleUnload)
  return () => window.removeEventListener('beforeunload', handleUnload)
}, [])

// Guard: don't mount WorkbenchComponent until localStorage is read
if (!ready) return null
```

---

## Layout tree structure

```
Root HORIZONTAL
  [0] activityBar   48px fixed
  [1] sidebar       variable, snap
  [2] VERTICAL branch
        [2,0] editor   flex
        [2,1] panel    variable, snap
  [3] secondarySidebar  variable, snap, hidden by default
```

Leaf depth-first order for `deserialize`: `[ab=0, sb=1, ed=2, pn=3, sc=4]`

---

## Important bugs that were fixed (do not revert)

### 1. Deserialize: view collapses to 0px
**Root cause:** Views added to BranchNode's SplitView while `this.size = 0` → proportions saved as `[0, 1]` → all layout calls multiplied by wrong proportions.

**Fix in `gridview.ts`:**
- `BranchNode.addChild` has `skipLayout = false` param; `GridView.deserialize` calls it with `skipLayout = true`
- `SplitView.layout()` now calls `this.saveProportions()` at the end

### 2. Snap sash disappears after collapse
**Root cause:** Sash render for panel/secondary had `rects.panel.height > 0` / `rects.secondary.width > 0` guards — when snapped to 0, sash was hidden and user couldn't re-expand.

**Fix in `WorkbenchComponent.tsx`:** Those guards were removed. `isBranchSashEnabled()` already handles snap views at size=0.

### 3. Visibility not serialized
**Root cause:** `serializeNode` was saving size=0 for hidden views without marking them hidden.

**Fix in `gridview.ts`:**
- `serializeNode`: hidden leaf → `{ type: 'leaf', size: cachedVisibleSize, visible: false }`
- `deserializeNode`: `visible === false` → adds as `{ type: 'invisible', cachedVisibleSize }`
- `WorkbenchComponent.tsx`: after deserialize, syncs `visRef` from actual grid visibility

---

## Separation of concerns

WorkbenchComponent **only** serializes the macro grid (sizes + visibility of 5 areas).

Each component inside is responsible for its own state:
- PaneComposite → pane collapse/expand
- Editor → open files, scroll, cursor
- Panel → active tab

The app coordinates all these separate serialize calls.

---

## Key constraints

- Engine (SplitView / Grid layers) = pure TypeScript, **zero React deps**
- React only in the renderer layer (`lib/vscode-layout-remake/react/`)
- All sizes in **absolute pixels** (not weight/ratio)
- Public API stable; internals are swap-safe

---

## Demo page

`app/workbench-demo/page.tsx` — full working demo with activity bar, sidebar panes, editor, panel, secondary sidebar, status bar, auto-save/restore.
