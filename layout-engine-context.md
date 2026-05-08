# Context: Layout Engine Rewrite — MQ Smart Learning Platform

## Mục tiêu

Build một **layout engine hoàn chỉnh, rep 1-1 với VS Code**, dùng trong một desktop app (Electron + Next.js static export). Engine này sẽ hoạt động theo kiểu **shadcn-style** — copy vào `lib/` và own luôn, không phải npm package.

**Quan trọng:** Mục tiêu không phải chỉ implement SplitView và Pane. Mà là implement **toàn bộ hệ thống layout của VS Code** — bao gồm tất cả các primitives, widgets, và layers mà VS Code dùng để tổ chức UI. Nếu VS Code có thêm bất kỳ component layout nào khác ngoài những thứ được liệt kê dưới đây, hãy research thêm và implement luôn.

---

## Tech Stack

- Electron 40+
- Next.js 16 (static export — `output: "export"`)
- React 19
- TypeScript strict
- Tailwind CSS v4
- Monaco Editor (`@monaco-editor/react`)

---

## VS Code Layout System — Các layer cần implement

### Layer 1 — SplitView (primitive engine)

**Source:** `src/vs/base/browser/ui/splitview/splitview.ts`

Đây là engine cốt lõi tính toán size, resize, và sash.

**Các đặc điểm quan trọng:**
- Size model: **pixel tuyệt đối** (không phải weight/ratio)
- `layout(size: number, offset: number)` — size tính bằng px
- **Cascade resize**: khi kéo sash, nếu pane liền kề đạt `minSize` thì steal space từ pane tiếp theo, cứ thế cascade theo cả hai chiều
- **Priority system**: mỗi view có priority, view có priority cao hơn sẽ được resize trước khi window thay đổi size
- Sash có `hitAreaPx` (vùng có thể click) lớn hơn `thicknessPx` (độ dày visual)
- `setPointerCapture` khi drag để tránh mất event khi chuột ra ngoài
- Hỗ trợ cả `Orientation.HORIZONTAL` và `Orientation.VERTICAL`
- `Invisible sizing`: pane có thể bị ẩn nhưng vẫn giữ cached size để restore

### Layer 2 — Grid (dùng cho Editor area)

**Source:** `src/vs/base/browser/ui/grid/grid.ts` và `src/vs/base/browser/ui/grid/gridview.ts`

Grid là layer trên SplitView, cho phép tạo layout 2D (rows và columns lồng nhau tùy ý).

**Đặc điểm:**
- `SerializableGrid` — grid có thể serialize/deserialize state để restore sau khi restart
- Mỗi cell trong grid implement `ISerializableView`
- Dùng để quản lý **Editor Groups** (khu vực editor chính, cho phép split editor theo nhiều hướng)
- Khác SplitView: Grid cho phép split cả horizontal lẫn vertical trong cùng một container

### Layer 3 — Pane + PaneComposite

**Source:** `src/vs/workbench/browser/parts/views/paneViewlet.ts`

Wrapper cho mỗi view trong SplitView, dùng trong Sidebar và Panel.

**Đặc điểm:**
- **Header** (title + icon + action buttons): luôn hiển thị dù collapsed
- **Body**: ẩn khi collapsed
- Khi collapse: SplitView set size về đúng bằng header height (~22px), body bị hidden
- **PaneComposite** / **ViewContainer**: quản lý nhóm các Pane (ví dụ: toàn bộ Primary Sidebar là một ViewContainer chứa Explorer, Timeline, Outline...)

**Ví dụ cấu trúc:**
```
ViewContainer (Primary Sidebar)
└── SplitView (vertical)
    ├── Pane: Explorer
    │   ├── Header  ← luôn hiện, click để toggle collapse
    │   └── Body    ← ẩn khi collapsed
    ├── Pane: Timeline
    │   ├── Header
    │   └── Body
    └── Pane: Outline
        ├── Header
        └── Body
```

### Layer 4 — Parts (top-level workbench regions)

**Source:** `src/vs/workbench/browser/parts/`

VS Code chia toàn bộ workbench thành các **Parts** cố định:

| Part | Mô tả |
|---|---|
| `TitlebarPart` | Thanh title bar trên cùng (app menu, window controls) |
| `ActivityBarPart` | Cột icon dọc bên trái (Explorer, Search, Git...) |
| `SidebarPart` | Panel bên trái chứa PaneComposite (Explorer, Search...) |
| `EditorPart` | Khu vực editor chính, dùng SerializableGrid |
| `PanelPart` | Panel phía dưới (Terminal, Output, Problems...) |
| `AuxiliaryBarPart` | Panel bên phải (Secondary Sidebar) |
| `StatusBarPart` | Thanh status bar dưới cùng |

### Layer 5 — Workbench Layout (orchestrator)

**Source:** `src/vs/workbench/browser/layout.ts`

Class `Layout` là orchestrator tổng thể, dùng `SerializableGrid` để sắp xếp tất cả các Parts với nhau.

**Đặc điểm:**
- Quản lý visibility của từng Part (show/hide sidebar, panel...)
- Lưu và restore layout state giữa các session
- Handle window resize — redistribute space theo priority
- Các Parts implement `ISerializableView` để tham gia vào grid

---

## Layout hiện tại của project (`next-workbench`) — cần rewrite

### Structure cũ:
```
src/
├── engine/
│   ├── types.ts          ← LayoutNode, SplitNode, LeafNode
│   ├── treeUtils.ts      ← clonePathNode, updateNodeAtPath
│   ├── createNode.ts     ← createSplit, createLeaf
│   ├── resize.ts         ← applyResize, enforceMinSize/Max
│   ├── collapse.ts       ← toggleCollapse
│   └── nodeSizeCache.ts  ← WeakMap cache
├── hooks/
│   └── LayoutContext.tsx
├── renderer/
│   └── Workbench.tsx
└── index.ts
```

### Những gì đã đúng (nên giữ lại concept):
- Engine hoàn toàn tách khỏi React (pure functions, không import React)
- Immutable tree + structural sharing (`clonePathNode` chỉ clone ancestors trên path)
- Sash có `hitAreaPx` vs `thicknessPx` tách biệt
- `setPointerCapture` khi drag

### Những gì sai / cần rewrite:
- **Size model**: đang dùng weight (0-1) → cần đổi sang pixel tuyệt đối
- **Resize algorithm**: chỉ resize giữa 2 pane liền kề → cần implement cascade
- **`document.getElementById`** bị gọi trong render function → không React-idiomatic
- **`useEffect` dependency array trống** nhưng dùng `path` và `node.dir` bên trong → stale closure
- Không có Pane layer (header + body + collapse behavior)
- Không có Grid layer (cho editor area)
- Không có Parts system

---

## Yêu cầu kỹ thuật bắt buộc

1. **Engine thuần TypeScript**, không phụ thuộc React. Renderer là React layer riêng biệt.
2. **Public API stable** — sau này có thể swap internal implementation mà không đụng renderer.
3. **Shadcn-style** — người dùng copy vào project và own luôn.
4. **Pixel-based sizing** — tất cả size, offset, min/max đều tính bằng px.
5. **Cascade resize** phải implement đúng như VS Code.
6. **Serialize/deserialize** layout state để restore sau restart.
7. Engine không được có side effects — tất cả mutations đi qua pure functions trả về state mới.

---

## Scope của task

Implement **toàn bộ hệ thống layout** bao gồm:

- [ ] SplitView engine (pixel-based, cascade resize, priority)
- [ ] Grid / SerializableGrid (2D layout cho editor area)
- [ ] Pane + PaneComposite (header/body, collapse behavior)
- [ ] Parts system (Titlebar, ActivityBar, Sidebar, Editor, Panel, StatusBar)
- [ ] Workbench Layout orchestrator
- [ ] React renderer layer cho tất cả các components trên
- [ ] Serialize/deserialize toàn bộ layout state

Nếu trong quá trình research VS Code source còn có thêm layout primitive nào khác, hãy implement luôn.
