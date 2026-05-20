# vscode-layout-remake — Usage Guide

Thư viện này được xây dựng theo kiến trúc 5 lớp, từ trong ra ngoài:

```
SplitView (engine)
  └── SplitViewComponent (React wrapper)
        └── GridViewComponent (recursive layout)
              └── PaneCompositeComponent (collapsible pane list)
                    └── WorkbenchComponent (full VS Code layout)
```

Mỗi lớp có thể dùng độc lập. Bạn không cần dùng `WorkbenchComponent` nếu chỉ cần một layout đơn giản.

---

## SashConfig — Cấu hình sash dùng chung

`SashConfig` được chấp nhận bởi **tất cả** các component có sash. Truyền một object duy nhất từ trên xuống để đảm bảo visual thống nhất.

```typescript
import type { SashConfig } from '@/lib/vscode-layout-remake/react/SashComponent'

const SASH: SashConfig = {
  hitArea:        8,    // px — vùng có thể click/drag (ẩn), default 8
  visualSize:     1,    // px — độ dày đường kẻ khi idle, default 1
  hoverVisualSize: 3,   // px — độ dày khi hover/drag, default = visualSize
  color:          '#3c3c3c',  // màu khi idle
  hoverColor:     '#0078d4',  // màu khi hover/drag
}
```

Tất cả field đều optional — bỏ qua field nào để dùng giá trị mặc định.

---

## Layer 1 — SplitView (engine thuần TypeScript)

`SplitView` là engine chia không gian theo một trục (ngang hoặc dọc). Đây là lớp thấp nhất, không có React.

### Khi nào dùng trực tiếp

Khi bạn cần kiểm soát hoàn toàn — ví dụ: xây một layout tùy chỉnh không theo mẫu VS Code, hoặc cần gọi các method như `resizeView`, `setViewVisible` từ code bên ngoài.

### Khởi tạo

```typescript
import { SplitView, Orientation } from '@/lib/vscode-layout-remake/splitview'
import type { IView } from '@/lib/vscode-layout-remake/splitview'

const sv = new SplitView({
  orientation:        Orientation.HORIZONTAL, // hoặc VERTICAL
  proportionalLayout: true,                   // default true
})
```

### IView — interface mỗi "ô" phải implement

```typescript
const myView: IView = {
  minimumSize: 100,                   // px — không thể nhỏ hơn
  maximumSize: Number.POSITIVE_INFINITY, // px — không giới hạn
  priority:    LayoutPriority.Normal, // Normal | Low | High
  proportionalLayout: true,           // tham gia co giãn tỉ lệ khi resize window
  snap: false,                        // snap về 0 khi kéo sash gần minimumSize

  onDidChange: () => () => {},        // subscribe constraint changes — trả về unsubscribe fn

  layout(size, offset) {
    // SplitView gọi cái này sau mỗi lần tính toán
    // size   = chiều rộng/cao của view này (px)
    // offset = khoảng cách từ đầu SplitView đến view này (px)
    console.log(`size=${size}, offset=${offset}`)
  },

  setVisible(visible) {               // optional — gọi khi show/hide
    console.log('visible:', visible)
  },
}
```

#### Giải thích các field quan trọng

| Field | Mô tả |
|---|---|
| `priority` | Thứ tự resize khi window thay đổi size. `High` = resize trước (Editor), `Low` = resize sau (Sidebar). Chỉ có hiệu lực khi `proportionalLayout: false`. |
| `proportionalLayout` | `true` = view này co giãn tỉ lệ theo container. `false` = giữ size cố định khi window resize. |
| `snap` | Khi kéo sash đến gần `minimumSize`, view nhảy thẳng về 0 thay vì dừng ở min. Kéo ngược lại nhảy về `minimumSize`. Đây là behavior của sidebar VS Code khi kéo vào. |
| `onDidChange` | View tự báo SplitView khi constraint của nó thay đổi. Trong thực tế, nếu view không tự thay đổi constraint, dùng `() => () => {}`. |

### Thêm view và layout

```typescript
sv.addView(viewA, 240)   // 240px
sv.addView(viewB, Sizing.Distribute)  // chia đều space còn lại
sv.addView(viewC, 0, 1)  // index 1 — chèn ở giữa

sv.layout(containerWidth) // gọi sau khi add xong, và khi container resize
```

### Public API — SplitView

```typescript
// Resize một view
sv.resizeView(index: number, size: number): void

// Ẩn/hiện một view (lưu cached size, restore khi show lại)
sv.setViewVisible(index: number, visible: boolean): void

// Lấy size hiện tại
sv.getViewSize(index: number): number

// Kiểm tra view có visible không
sv.isViewVisible(index: number): boolean

// Kiểm tra sash giữa view[index] và view[index+1] có active không
sv.isSashEnabled(index: number): boolean

// Sash drag API (thường không cần gọi trực tiếp — SashComponent lo)
sv.startSashDrag(index: number, position: number): void
sv.moveSashDrag(position: number): void
sv.endSashDrag(): void

// Dọn dẹp
sv.dispose(): void
```

### Sizing strategies khi addView

```typescript
import type { Sizing } from '@/lib/vscode-layout-remake/splitview'

sv.addView(view, 240)                               // số px cố định
sv.addView(view, { type: 'distribute' })            // chia đều với các view khác
sv.addView(view, { type: 'split', index: 1 })       // lấy nửa size của view[1]
sv.addView(view, { type: 'invisible', cachedVisibleSize: 240 }) // ẩn ngay, cached = 240px
```

### Restore layout từ saved state

```typescript
import type { ISplitViewDescriptor } from '@/lib/vscode-layout-remake/splitview'

const descriptor: ISplitViewDescriptor = {
  size: 1200,  // tổng size lúc serialize
  views: [
    { size: 240, visible: true,  view: viewA },
    { size: 200, visible: false, view: viewB }, // ẩn, cached = 200px
    { size: 760, visible: true,  view: viewC },
  ],
}

const sv = new SplitView({ descriptor })
sv.layout(container.offsetWidth)
```

---

## Layer 2 — SplitViewComponent (React)

`SplitViewComponent` là React wrapper của `SplitView`. Tự quản lý engine lifecycle, ResizeObserver, và render sash.

### Import

```typescript
import { SplitViewComponent } from '@/lib/vscode-layout-remake/react/splitview'
import type { ViewConfig } from '@/lib/vscode-layout-remake/react/splitview'
import { Orientation } from '@/lib/vscode-layout-remake/splitview'
```

### Ví dụ cơ bản

```tsx
<SplitViewComponent
  orientation={Orientation.HORIZONTAL}
  sashConfig={SASH}
  views={[
    {
      initialSize:  240,
      minimumSize:  100,
      maximumSize:  400,
      snap:         true,
      children:     <Sidebar />,
    },
    {
      initialSize:  800,
      minimumSize:  200,
      children:     <Editor />,
    },
  ]}
/>
```

### ViewConfig

```typescript
interface ViewConfig {
  initialSize:        number              // size ban đầu (px)
  minimumSize?:       number              // default 0
  maximumSize?:       number              // default Infinity
  priority?:          LayoutPriority
  proportionalLayout?: boolean
  snap?:              boolean             // snap về 0 khi kéo gần min
  children:           React.ReactNode
}
```

### Props của SplitViewComponent

| Prop | Type | Default | Mô tả |
|---|---|---|---|
| `views` | `ViewConfig[]` | required | Danh sách view theo thứ tự |
| `orientation` | `Orientation` | `HORIZONTAL` | Chiều chia (ngang/dọc) |
| `sashConfig` | `SashConfig` | `{}` | Style cho tất cả sash |
| `className` | `string` | — | CSS class cho container |
| `style` | `CSSProperties` | — | Inline style cho container |

> **Lưu ý:** `views` được treat như `defaultValue` — thay đổi array sau khi mount sẽ **không** có effect. Engine chỉ đọc `views` một lần khi mount.

### Kết nối với resize từ bên ngoài

`SplitViewComponent` không expose ref. Nếu cần gọi `resizeView` hay `setViewVisible` programmatically, dùng `SplitView` engine trực tiếp thay vì component này. `SplitViewComponent` phù hợp cho layout tĩnh.

---

## Layer 3 — GridViewComponent (layout đệ quy)

`GridViewComponent` cho phép lồng nhiều `SplitView` vào nhau theo bất kỳ cấu trúc cây nào — mỗi node là một `SplitView` với orientation riêng.

### Import

```typescript
import { GridViewComponent } from '@/lib/vscode-layout-remake/react/GridViewComponent'
import type { GVNodeConfig, GVLeafConfig, GVBranchConfig } from '@/lib/vscode-layout-remake/react/GridViewComponent'
import { Orientation } from '@/lib/vscode-layout-remake/splitview'
```

### Ví dụ: layout 3 vùng kiểu VS Code

```tsx
<GridViewComponent
  orientation={Orientation.HORIZONTAL}
  sashConfig={SASH}
  views={[
    // Sidebar — leaf
    { initialSize: 240, minimumSize: 100, snap: true, children: <Sidebar /> },

    // Cột giữa — branch (chia dọc)
    {
      orientation: Orientation.VERTICAL,
      initialSize: 800,
      views: [
        { initialSize: 600, minimumSize: 200, children: <Editor /> },
        { initialSize: 200, minimumSize: 60,  children: <Terminal /> },
      ],
    },
  ]}
/>
```

### GVNodeConfig

Mỗi node là `GVLeafConfig` hoặc `GVBranchConfig`:

```typescript
// Leaf — ô chứa nội dung
interface GVLeafConfig {
  initialSize:  number
  minimumSize?: number
  maximumSize?: number
  snap?:        boolean
  children:     React.ReactNode
}

// Branch — chia tiếp theo orientation
interface GVBranchConfig {
  orientation:  Orientation   // HORIZONTAL | VERTICAL
  initialSize:  number
  minimumSize?: number
  views:        GVNodeConfig[]  // đệ quy — có thể lồng vô hạn
}
```

`sashConfig` được tự động truyền xuống tất cả các level — không cần repeat.

---

## Layer 4 — Grid (engine, public API)

`Grid` là public API của `GridView` — dùng để build layout phức tạp với imperative control (resize, toggle visibility).

### Import

```typescript
import { Grid, Direction } from '@/lib/vscode-layout-remake/grid'
import type { IView } from '@/lib/vscode-layout-remake/grid'
```

### IView cho Grid

`IView` của Grid mở rộng IView của SplitView, thêm 4 trường kích thước theo 2 trục:

```typescript
const myView: IView = {
  minimumWidth:  100,
  maximumWidth:  Number.POSITIVE_INFINITY,
  minimumHeight: 0,
  maximumHeight: Number.POSITIVE_INFINITY,
  onDidChange: () => () => {},
  layout(width, height, top, left) {
    // Gọi sau mỗi layout với 4 giá trị tuyệt đối
    // Dùng để đặt position: absolute cho từng vùng trong React
  },
}
```

### Xây layout

```typescript
const sidebar = makeView(...)
const editor  = makeView(...)
const panel   = makeView(...)

const g = new Grid(sidebar)                            // view đầu tiên
g.addView(editor, 0,   sidebar, Direction.Right)       // editor bên phải sidebar
g.addView(panel,  200, editor,  Direction.Down)        // panel bên dưới editor

g.layout(containerWidth, containerHeight)              // gọi sau khi build xong
```

`Direction` enum:
```typescript
enum Direction { Up, Down, Left, Right }
```

### Public API — Grid

```typescript
// Thêm view tương đối với view khác
g.addView(view: IView, size: number, referenceView: IView, direction: Direction): void

// Xóa view
g.removeView(view: IView): void

// Resize — chỉ cần truyền axis cần resize
g.resizeView(view: IView, size: { width?: number; height?: number }): void

// Toggle visibility — lưu cached size, restore khi show lại
g.setViewVisible(view: IView, visible: boolean): void

// Layout lại (gọi khi container resize)
g.layout(width: number, height: number): void

// Dọn dẹp
g.dispose(): void
```

### Ví dụ: nút toggle sidebar với Grid

```typescript
// Trong useEffect setup
const g = new Grid(sidebarView)
g.addView(editorView, 0, sidebarView, Direction.Right)
g.layout(container.offsetWidth, container.offsetHeight)

// Nút toggle
let sidebarVisible = true
function toggleSidebar() {
  sidebarVisible = !sidebarVisible
  g.setViewVisible(sidebarView, sidebarVisible)
}
```

---

## Layer 5 — PaneCompositeComponent (pane list có thể collapse)

`PaneCompositeComponent` là danh sách các pane xếp dọc, mỗi pane có header clickable để collapse/expand. Đây là component dùng cho Sidebar Explorer, Outline, v.v.

### Import

```typescript
import { PaneCompositeComponent } from '@/lib/vscode-layout-remake/react/pane'
import type { IPaneConfig } from '@/lib/vscode-layout-remake/pane'
```

### Ví dụ

```tsx
const PANES: IPaneConfig[] = [
  {
    title:           'Explorer',
    defaultSize:     300,       // chiều cao body ban đầu (px)
    minimumBodySize: 60,        // không thể collapse nhỏ hơn (khi expanded)
    defaultCollapsed: false,
    children: <FileTree />,
  },
  {
    title:           'Outline',
    defaultSize:     180,
    minimumBodySize: 60,
    defaultCollapsed: true,     // ẩn ngay từ đầu
    children: <OutlineTree />,
  },
]

<PaneCompositeComponent panes={PANES} sashConfig={SASH} />
```

### IPaneConfig

| Field | Type | Default | Mô tả |
|---|---|---|---|
| `title` | `string` | required | Chữ hiển thị trên header |
| `children` | `ReactNode` | required | Nội dung body |
| `defaultSize` | `number` | `150` | Chiều cao body ban đầu (px) |
| `minimumBodySize` | `number` | `60` | Body không thể nhỏ hơn (khi expanded) |
| `maximumBodySize` | `number` | `Infinity` | Body không thể lớn hơn |
| `defaultCollapsed` | `boolean` | `false` | Collapsed ngay từ đầu |

### Behavior

- Click header → collapse/expand pane đó
- Sash giữa 2 pane chỉ xuất hiện khi **cả hai đều expanded** (collapsed pane có min=max=22px nên không resize được)
- Size trước khi collapse được lưu lại và restore khi expand
- Sash giữa pane collapsed và bất kỳ pane nào khác tự động bị disabled

### Không có ref — collapse là internal state

`PaneCompositeComponent` không expose ref để collapse từ bên ngoài. Nếu cần toggle programmatically, bạn phải lift state lên và truyền xuống qua props (hoặc extend component).

---

## Layer 6 — WorkbenchComponent (full VS Code layout)

`WorkbenchComponent` là component tổng, hardcode cây layout VS Code:

```
HORIZONTAL root
  ├── [0] ActivityBar  — fixed 48px
  ├── [1] Sidebar      — resizable
  ├── [2] VERTICAL branch
  │     ├── [2,0] Editor  — flex (absorbs space)
  │     └── [2,1] Panel   — resizable
  └── [3] SecondarySidebar — resizable, ẩn mặc định
StatusBar — ngoài grid, fixed 22px ở bottom
```

### Import

```typescript
import { WorkbenchComponent } from '@/lib/vscode-layout-remake/react/workbench'
import type { WorkbenchHandle } from '@/lib/vscode-layout-remake/react/workbench'
```

### Ví dụ đầy đủ

```tsx
import { useRef } from 'react'
import { WorkbenchComponent } from '@/lib/vscode-layout-remake/react/workbench'
import type { WorkbenchHandle } from '@/lib/vscode-layout-remake/react/workbench'
import { PaneCompositeComponent } from '@/lib/vscode-layout-remake/react/pane'
import type { IPaneConfig } from '@/lib/vscode-layout-remake/pane'
import type { SashConfig } from '@/lib/vscode-layout-remake/react/SashComponent'

const SASH: SashConfig = {
  hitArea: 8, visualSize: 1, hoverVisualSize: 3,
  color: '#3c3c3c', hoverColor: '#0078d4',
}

const SIDEBAR_PANES: IPaneConfig[] = [
  { title: 'Explorer', defaultSize: 300, children: <FileTree /> },
  { title: 'Outline',  defaultSize: 180, children: <Outline /> },
]

export default function Page() {
  const wbRef = useRef<WorkbenchHandle>(null)

  return (
    <div style={{ width: '100vw', height: '100vh', overflow: 'hidden' }}>
      <WorkbenchComponent
        ref={wbRef}
        sashConfig={SASH}

        // Kích thước ban đầu — treat như defaultValue, không reactive
        defaultSidebarWidth={240}
        defaultPanelHeight={200}
        defaultSecondarySidebarWidth={220}
        defaultSecondarySidebarVisible={false}

        // Các slot
        activityBar={<ActivityBar wb={wbRef} />}
        sidebar={<PaneCompositeComponent panes={SIDEBAR_PANES} sashConfig={SASH} />}
        editor={<Editor />}
        panel={<Panel />}
        secondarySidebar={<SecondarySidebar />}
        statusBar={<StatusBar wb={wbRef} />}
      />
    </div>
  )
}
```

### Props của WorkbenchComponent

| Prop | Type | Default | Mô tả |
|---|---|---|---|
| `ref` | `Ref<WorkbenchHandle>` | — | Handle để gọi toggle |
| `activityBar` | `ReactNode` | required | Vùng icon bên trái (48px cố định) |
| `sidebar` | `ReactNode` | required | Sidebar chính (thường là PaneCompositeComponent) |
| `editor` | `ReactNode` | required | Vùng editor chính |
| `panel` | `ReactNode` | required | Panel bottom (terminal, output...) |
| `secondarySidebar` | `ReactNode` | — | Sidebar phụ bên phải |
| `statusBar` | `ReactNode` | — | Status bar bottom (22px cố định) |
| `sashConfig` | `SashConfig` | `{}` | Style sash cho toàn workbench |
| `defaultSidebarWidth` | `number` | `240` | Width sidebar khi mount |
| `defaultPanelHeight` | `number` | `200` | Height panel khi mount |
| `defaultSecondarySidebarWidth` | `number` | `200` | Width secondary sidebar khi mount |
| `defaultSecondarySidebarVisible` | `boolean` | `false` | Secondary sidebar có hiện ngay không |

> Tất cả `default*` props được treat như `defaultValue` — thay đổi sau khi mount không có effect.

### WorkbenchHandle — toggle programmatically

```typescript
interface WorkbenchHandle {
  toggleSidebar():          void  // ẩn/hiện sidebar chính
  togglePanel():            void  // ẩn/hiện panel bottom
  toggleSecondarySidebar(): void  // ẩn/hiện secondary sidebar
}
```

Sử dụng qua `ref`:

```tsx
const wbRef = useRef<WorkbenchHandle>(null)

// Trong bất kỳ component con nào được truyền wbRef
<button onClick={() => wbRef.current?.toggleSidebar()}>
  Toggle Sidebar
</button>
```

### Truyền ref xuống ActivityBar / StatusBar

Vì `wbRef` cần được dùng bởi ActivityBar và StatusBar (để toggle layout), truyền nó như prop:

```tsx
function ActivityBar({ wb }: { wb: React.RefObject<WorkbenchHandle | null> }) {
  return (
    <button onClick={() => wb.current?.toggleSidebar()}>
      ⎇
    </button>
  )
}

// Trong Page
<WorkbenchComponent
  activityBar={<ActivityBar wb={wbRef} />}
  // ...
/>
```

---

## Kết hợp các layer — sơ đồ luồng

```
WorkbenchComponent
  │
  ├── quản lý Grid engine (imperative, không React)
  │     ├── Grid.addView(activityBarView, ...)
  │     ├── Grid.addView(sidebarView, ...)
  │     ├── Grid.addView(editorView, ...)
  │     ├── Grid.addView(secondaryView, ...)
  │     └── Grid.addView(panelView, ...)   ← addView Down tạo VERTICAL branch
  │
  ├── mỗi IView.layout(w, h, top, left) → cập nhật React state (rects)
  │
  ├── render các div position:absolute dựa trên rects
  │     ├── <div style={{ left: rects.sidebar.left, ... }}> {sidebar} </div>
  │     └── ... (editor, panel, secondary, activityBar)
  │
  ├── render SashComponent cho mỗi sash cần thiết
  │     ├── SashComponent onDragStart/Move/End → gọi Grid.gridview.startBranchSashDrag(...)
  │     └── (sash kéo → engine cập nhật → IView.layout gọi lại → rects update → re-render)
  │
  └── expose WorkbenchHandle qua ref
        └── toggleSidebar() → Grid.setViewVisible(sidebarView, next)
```

---

## Tóm tắt — chọn layer nào?

| Tình huống | Layer phù hợp |
|---|---|
| Layout VS Code đầy đủ | `WorkbenchComponent` |
| Layout tùy chỉnh có toggle/resize programmatic | `Grid` + React state thủ công |
| Layout tĩnh lồng nhau đơn giản | `GridViewComponent` |
| Chia đôi màn hình một chiều | `SplitViewComponent` |
| Danh sách panel có collapse/expand | `PaneCompositeComponent` |
| Build framework cho framework khác (Svelte, vanilla) | `SplitView` / `Grid` engine trực tiếp |
