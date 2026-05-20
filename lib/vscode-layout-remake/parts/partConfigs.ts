import type { IPartConfig } from './type'

const INF = Number.POSITIVE_INFINITY

// ─── ActivityBar ──────────────────────────────────────────────────
// Thin vertical strip on the far left. Width is fixed at 48px.

export const ACTIVITY_BAR_CONFIG: IPartConfig = {
    id: 'activitybar',
    minimumWidth:  48,
    maximumWidth:  48,
    minimumHeight: 0,
    maximumHeight: INF,
    defaultWidth:  48,
    defaultHeight: 0,
    proportionalLayout: false, // fixed width — never participates in proportional resize
    defaultVisible: true,
}

// ─── Primary Sidebar ──────────────────────────────────────────────
// Collapsible panel left of the editor. Holds a PaneComposite.

export const SIDEBAR_CONFIG: IPartConfig = {
    id: 'sidebar',
    minimumWidth:  170,
    maximumWidth:  INF,
    minimumHeight: 0,
    maximumHeight: INF,
    defaultWidth:  240,
    defaultHeight: 0,
    proportionalLayout: false, // sidebar holds size during window resize
    defaultVisible: true,
}

// ─── Editor ───────────────────────────────────────────────────────
// Main editing area. Absorbs leftover space — always proportional.

export const EDITOR_CONFIG: IPartConfig = {
    id: 'editor',
    minimumWidth:  100,
    maximumWidth:  INF,
    minimumHeight: 0,
    maximumHeight: INF,
    defaultWidth:  0, // takes remaining space
    defaultHeight: 0,
    proportionalLayout: true,
    defaultVisible: true,
}

// ─── Panel ────────────────────────────────────────────────────────
// Bottom panel (Terminal / Output / Problems). Toggled with Ctrl+J.

export const PANEL_CONFIG: IPartConfig = {
    id: 'panel',
    minimumWidth:  0,
    maximumWidth:  INF,
    minimumHeight: 60,
    maximumHeight: INF,
    defaultWidth:  0,
    defaultHeight: 200,
    proportionalLayout: false,
    defaultVisible: true,
}

// ─── Secondary Sidebar ────────────────────────────────────────────
// Optional right-side panel. Toggled with Ctrl+Alt+B.

export const SECONDARY_SIDEBAR_CONFIG: IPartConfig = {
    id: 'secondarySidebar',
    minimumWidth:  170,
    maximumWidth:  INF,
    minimumHeight: 0,
    maximumHeight: INF,
    defaultWidth:  200,
    defaultHeight: 0,
    proportionalLayout: false,
    defaultVisible: false, // hidden by default, like VS Code
}

// ─── Status Bar ───────────────────────────────────────────────────
// Thin horizontal strip at the very bottom. Height is fixed at 22px.

export const STATUS_BAR_CONFIG: IPartConfig = {
    id: 'statusbar',
    minimumWidth:  0,
    maximumWidth:  INF,
    minimumHeight: 22,
    maximumHeight: 22,
    defaultWidth:  0,
    defaultHeight: 22,
    proportionalLayout: false, // fixed height
    defaultVisible: true,
}

// ─── All configs ──────────────────────────────────────────────────

export const PART_CONFIGS = {
    activitybar:      ACTIVITY_BAR_CONFIG,
    sidebar:          SIDEBAR_CONFIG,
    editor:           EDITOR_CONFIG,
    panel:            PANEL_CONFIG,
    secondarySidebar: SECONDARY_SIDEBAR_CONFIG,
    statusbar:        STATUS_BAR_CONFIG,
} as const
