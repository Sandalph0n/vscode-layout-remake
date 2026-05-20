
/**
 * Controls the order in which views are resized when the SplitView container changes size.
 * High-priority views resize first (e.g. Editor — flexible, absorbs space changes freely).
 * Low-priority views resize last (e.g. Sidebar — holds its size as long as possible).
 * Only relevant when proportionalLayout is false.
 */
export enum LayoutPriority { Normal, Low, High }

export enum Orientation { VERTICAL, HORIZONTAL }


/**
 * The interface every panel must implement to participate in a SplitView.
 */
export interface IView {
    /** Minimum size in pixels. Set to 0 if there is no lower bound. */
    readonly minimumSize: number

    /** Maximum size in pixels. Set to Number.POSITIVE_INFINITY if there is no upper bound. */
    readonly maximumSize: number

    /**
     * Resize priority when the container size changes.
     * High = resized first, Low = resized last, Normal = in between.
     * Only used when proportionalLayout is false.
     */
    readonly priority?: LayoutPriority

    /**
     * Whether this view participates in proportional layout.
     * When true (default), the view scales proportionally when the container resizes.
     * Set to false to keep this view at a fixed size during window resize (e.g. Sidebar).
     */
    readonly proportionalLayout?: boolean

    /**
     * When true, dragging the sash close to this view's minimumSize causes it to
     * snap to 0 (fully hidden) instead of stopping at minimumSize.
     * Dragging back snaps it to minimumSize again.
     * This is the behavior seen when collapsing the VS Code sidebar by dragging.
     */
    readonly snap?: boolean

    /**
     * Subscribe to constraint changes on this view (minimumSize, maximumSize, snap, etc).
     * The SplitView calls this to know when it needs to relayout.
     * The emitted value is the view's new preferred size, or undefined to let the
     * SplitView recalculate based on constraints alone.
     * Returns an unsubscribe function.
     */
    readonly onDidChange: (listener: (size: number | undefined) => void) => () => void

    /**
     * Called by the SplitView after every layout calculation.
     * @param size  The view's new size in pixels along the SplitView axis.
     * @param offset  The view's distance from the start of the SplitView in pixels.
     *                Useful when the view needs to know its absolute position
     *                (e.g. for rendering sticky headers at the correct scroll position).
     */
    layout(size: number, offset: number): void

    /**
     * Called when the SplitView hides or shows this view (size collapses to 0 or restores).
     * Use this to pause rendering, stop animations, or release resources when hidden.
     * Optional — not all views need to react to visibility changes.
     */
    setVisible?(visible: boolean): void
}

/**
 * Strategy for redistributing space when a view is added or removed.
 *
 * - distribute: spread the freed/needed space evenly across all other views.
 * - split:      take from or give to a single specific view (by index), like splitting a panel in two.
 * - invisible:  the view is added/removed without occupying any visible space.
 *               Its last known size is cached so it can be restored later.
 *               Used when restoring a saved layout that has hidden panels.
 */
export type Sizing =
    | { type: 'distribute' }
    | { type: 'split'; index: number }
    | { type: 'invisible'; cachedVisibleSize: number }


export interface ISplitViewOptions {
    readonly orientation?: Orientation

    /**
     * When true (default), views scale proportionally when the container resizes.
     * When false, the priority system is used instead.
     */
    readonly proportionalLayout?: boolean

    /**
     * Optional initial state. Pass this to restore a SplitView from a saved layout
     * instead of adding views one by one after construction.
     */
    readonly descriptor?: ISplitViewDescriptor
}

/**
 * A snapshot of a SplitView's full state, used to initialize or restore it.
 * Serialize this to disk to persist layout between sessions.
 */
export interface ISplitViewDescriptor {
    /** Total size of the SplitView container in pixels at the time of serialization. */
    readonly size: number
    readonly views: Array<{
        /** Whether the view is visible. Defaults to true. */
        readonly visible?: boolean
        /**
         * Size in pixels. If visible is false, this is the cached size that will be
         * restored when the view becomes visible again.
         */
        readonly size: number
        readonly view: IView
    }>
}


/**
 * Claude explaination in Vietnamese:
 * OK, tôi sẽ đi qua từng field một, tập trung vào những cái không tự giải thích được.
 * IView
 * priority?: LayoutPriority
 * 
 * Dùng khi cửa sổ app thay đổi size (resize window). SplitView cần co giãn các view con — nhưng co giãn theo thứ tự nào? Priority quyết định điều đó:
 * 
 * High → bị resize trước (thường là Editor — "quan trọng nhất, co giãn thoải mái")
 * Low → bị resize sau cùng (thường là Sidebar — "giữ size cố định càng lâu càng tốt")
 * Normal → ở giữa
 * Trong VS Code, khi bạn kéo nhỏ cửa sổ, Sidebar cố giữ nguyên size, Editor bị thu nhỏ trước. Đó là Low vs High priority.
 * 
 * proportionalLayout?: boolean
 * 
 * Cũng liên quan đến window resize. Khi bạn có 3 panel và kéo rộng cửa sổ ra, có 2 cách phân bổ space mới:
 * 
 * proportionalLayout: true (default) → mỗi panel lấy thêm space tỉ lệ với size hiện tại (panel lớn lấy nhiều hơn)
 * proportionalLayout: false → dùng priority thay thế
 * Mỗi view có thể opt-out khỏi proportional — ví dụ Sidebar muốn giữ nguyên size khi window resize, không tham gia vào tỉ lệ.
 * 
 * snap?: boolean
 * 
 * Khi kéo sash gần đến minimumSize của một view, thay vì dừng đúng tại minimumSize, view đó nhảy thẳng về 0 (ẩn hẳn). Rồi khi kéo ngược lại, nó nhảy trở lại về minimumSize.
 * 
 * Đây chính là behavior bạn thấy ở VS Code sidebar: kéo sash vào đủ xa → sidebar snap ẩn hẳn, không bao giờ "mắc kẹt" ở size nhỏ xíu.
 * 
 * onDidChange
 * 
 * View tự thông báo cho SplitView khi constraint của nó thay đổi. Ví dụ: một panel File Explorer đang open folder lớn có thể muốn tăng minimumSize của mình. Khi nó fire onDidChange, SplitView biết cần relayout.
 * 
 * Tham số size: number | undefined là preferred size mới — undefined nghĩa là "hãy tự tính lại theo constraints, tôi không có preference".
 * 
 * layout(size, offset)
 * 
 * SplitView gọi cái này sau mỗi lần tính toán xong, để thông báo cho view biết size và vị trí của mình.
 * 
 * size = chiều dài của view (px) theo trục của SplitView
 * offset = khoảng cách từ đầu SplitView đến view này (px)
 * offset cần thiết vì view đôi khi cần biết mình đang ở đâu — ví dụ để render sticky header đúng vị trí.
 * 
 * setVisible?(visible: boolean)
 * 
 * Khi SplitView hide một view (size = 0), nó gọi setVisible(false) để view đó có thể tự dọn dẹp — stop animation, pause rendering, release resources. Tương tự khi show lại. Optional vì không phải view nào cũng cần.
 * Sizing
 * Khi bạn add hoặc remove một view, space trống xuất hiện hoặc cần được lấy từ đâu đó. Sizing quyết định chiến lược:
 * 
 * distribute: chia đều space cho tất cả view còn lại
 * split: lấy/trả space chỉ với một view cụ thể (index) — như chia đôi một panel
 * invisible: view được add vào nhưng không chiếm space, chỉ lưu cached size để sau này restore. Dùng khi load lại layout từ saved state mà có panel đang ẩn
 * ISplitViewDescriptor
 * Dùng để khởi tạo SplitView với state có sẵn — thay vì add từng view một sau khi tạo, bạn truyền toàn bộ initial state vào constructor. Quan trọng cho serialize/deserialize: khi app restart, bạn đọc saved state và tạo lại SplitView đúng như lúc user tắt app.
 * 
 * 
 */