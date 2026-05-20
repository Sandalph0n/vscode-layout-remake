'use client'

import { GridViewComponent } from '@/lib/vscode-layout-remake/react/GridViewComponent'
import { Orientation } from '@/lib/vscode-layout-remake/splitview'

const SASH = { hitArea: 8, visualSize: 1, hoverVisualSize: 3, color: '#3c3c3c', hoverColor: '#0078d4' }
const FONT = '"Consolas", "Courier New", monospace'

// ─── Layout shell ─────────────────────────────────────────────────

export default function VSCodeDemoPage() {
    return (
        <div style={{ display: 'flex', flexDirection: 'column', height: '100vh', overflow: 'hidden', background: '#1e1e1e', color: '#cccccc', fontFamily: FONT, fontSize: 13 }}>
            <TitleBar />

            {/* Main area */}
            <div style={{ flex: 1, minHeight: 0, position: 'relative' }}>
                <GridViewComponent
                    orientation={Orientation.HORIZONTAL}
                    sashConfig={SASH}
                    views={[
                        { initialSize: 48, minimumSize: 48, maximumSize: 48, children: <ActivityBar /> },
                        { initialSize: 240, minimumSize: 80, snap: true, children: <Sidebar /> },
                        {
                            orientation: Orientation.VERTICAL,
                            initialSize: 700,
                            minimumSize: 200,
                            views: [
                                { initialSize: 500, minimumSize: 80, children: <EditorArea /> },
                                { initialSize: 200, minimumSize: 60, snap: true, children: <Panel /> },
                            ],
                        },
                        { initialSize: 200, minimumSize: 80, snap: true, children: <SecondarySidebar /> },
                    ]}
                />
            </div>

            <StatusBar />
        </div>
    )
}

// ─── Title bar ────────────────────────────────────────────────────

function TitleBar() {
    return (
        <div style={{ height: 35, background: '#3c3c3c', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, position: 'relative', userSelect: 'none' }}>
            {/* macOS traffic lights */}
            <div style={{ position: 'absolute', left: 12, display: 'flex', gap: 8 }}>
                {['#ff5f57', '#febc2e', '#28c840'].map((c, i) => (
                    <div key={i} style={{ width: 12, height: 12, borderRadius: '50%', background: c }} />
                ))}
            </div>
            <span style={{ fontSize: 13, color: '#cccccc' }}>vscode-layout-remake — Visual Studio Code</span>
        </div>
    )
}

// ─── Activity bar ─────────────────────────────────────────────────

const ACT_ICONS = [
    { label: 'Explorer',   icon: '⊞', active: true  },
    { label: 'Search',     icon: '⊘', active: false },
    { label: 'Source Ctrl',icon: '⎇', active: false },
    { label: 'Run',        icon: '▷', active: false },
    { label: 'Extensions', icon: '⊡', active: false },
]

function ActivityBar() {
    return (
        <div style={{ width: '100%', height: '100%', background: '#333333', display: 'flex', flexDirection: 'column', alignItems: 'center', paddingTop: 8, gap: 4 }}>
            {ACT_ICONS.map(({ label, icon, active }) => (
                <div
                    key={label}
                    title={label}
                    style={{
                        width: 40, height: 40,
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        fontSize: 20, cursor: 'pointer',
                        color: active ? '#ffffff' : '#858585',
                        borderLeft: active ? '2px solid #ffffff' : '2px solid transparent',
                    }}
                >
                    {icon}
                </div>
            ))}
        </div>
    )
}

// ─── Sidebar ──────────────────────────────────────────────────────

const FILE_TREE = [
    { name: 'vscode-layout-remake', depth: 0, open: true,  type: 'folder' },
    { name: 'app',                  depth: 1, open: true,  type: 'folder' },
    { name: 'vscode-demo',          depth: 2, open: true,  type: 'folder' },
    { name: 'page.tsx',             depth: 3, open: false, type: 'file'   },
    { name: 'grid-demo',            depth: 2, open: false, type: 'folder' },
    { name: 'split-view-demo',      depth: 2, open: false, type: 'folder' },
    { name: 'lib',                  depth: 1, open: true,  type: 'folder' },
    { name: 'vscode-layout-remake', depth: 2, open: true,  type: 'folder' },
    { name: 'splitview',            depth: 3, open: false, type: 'folder' },
    { name: 'grid',                 depth: 3, open: false, type: 'folder' },
    { name: 'SashComponent.tsx',    depth: 3, open: false, type: 'file'   },
    { name: 'package.json',         depth: 1, open: false, type: 'file'   },
    { name: 'tsconfig.json',        depth: 1, open: false, type: 'file'   },
]

function Sidebar() {
    return (
        <div style={{ width: '100%', height: '100%', background: '#252526', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
            <div style={{ padding: '10px 12px 6px', fontSize: 11, fontWeight: 700, color: '#bbbbbb', letterSpacing: '0.08em', flexShrink: 0 }}>
                EXPLORER
            </div>
            <div style={{ flex: 1, overflowY: 'auto', overflowX: 'hidden' }}>
                {FILE_TREE.map((item, i) => (
                    <div
                        key={i}
                        style={{
                            display: 'flex', alignItems: 'center', gap: 4,
                            paddingLeft: 12 + item.depth * 16,
                            height: 22, cursor: 'pointer', color: '#cccccc',
                            whiteSpace: 'nowrap', overflow: 'hidden',
                        }}
                    >
                        <span style={{ fontSize: 11, color: '#858585', width: 12, flexShrink: 0 }}>
                            {item.type === 'folder' ? (item.open ? '▾' : '▸') : ''}
                        </span>
                        <span style={{ fontSize: 13, color: item.type === 'folder' ? '#cccccc' : '#cccccc' }}>
                            {item.name}
                        </span>
                    </div>
                ))}
            </div>
        </div>
    )
}

// ─── Editor area ──────────────────────────────────────────────────

const TABS = [
    { name: 'page.tsx',          active: true  },
    { name: 'gridview.ts',       active: false },
    { name: 'SplitViewComponent.tsx', active: false },
]

const CODE_LINES: Array<[string, string][]> = [
    [[`'use client'`, 'str']],
    [],
    [[`import `, 'kw'], [`{ useEffect, useRef, useState } `, 'plain'], [`from `, 'kw'], [`'react'`, 'str']],
    [[`import `, 'kw'], [`{ SplitViewComponent } `, 'plain'], [`from `, 'kw'], [`'@/lib/vscode-layout-remake/splitview'`, 'str']],
    [[`import `, 'kw'], [`{ Orientation } `, 'plain'], [`from `, 'kw'], [`'@/lib/vscode-layout-remake/splitview'`, 'str']],
    [],
    [[`export default function `, 'kw'], [`WorkbenchLayout`, 'fn'], [`() {`, 'plain']],
    [[`    return `, 'kw'], [`(`, 'plain']],
    [[`        `, 'plain'], [`<SplitViewComponent`, 'tag']],
    [[`            orientation`, 'attr'], [`={Orientation.HORIZONTAL}`, 'plain']],
    [[`            views`, 'attr'], [`={[`, 'plain']],
    [[`                { initialSize: `, 'plain'], [`240`, 'num'], [`, snap: `, 'plain'], [`true`, 'kw'], [` },`, 'plain']],
    [[`                { initialSize: `, 'plain'], [`800`, 'num'], [`, minimumSize: `, 'plain'], [`200`, 'num'], [` },`, 'plain']],
    [[`            ]}`, 'plain']],
    [[`        />`, 'tag']],
    [[`    )`, 'plain']],
    [[`}`, 'plain']],
]

const TOKEN_COLOR: Record<string, string> = {
    kw:    '#569cd6',
    str:   '#ce9178',
    fn:    '#dcdcaa',
    tag:   '#4ec9b0',
    attr:  '#9cdcfe',
    num:   '#b5cea8',
    plain: '#cccccc',
}

function EditorArea() {
    return (
        <div style={{ width: '100%', height: '100%', background: '#1e1e1e', display: 'flex', flexDirection: 'column' }}>
            {/* Tabs */}
            <div style={{ display: 'flex', background: '#252526', flexShrink: 0, borderBottom: '1px solid #1e1e1e' }}>
                {TABS.map(t => (
                    <div key={t.name} style={{
                        padding: '0 20px', height: 35, display: 'flex', alignItems: 'center', gap: 8,
                        background: t.active ? '#1e1e1e' : 'transparent',
                        color: t.active ? '#ffffff' : '#969696',
                        borderTop: t.active ? '1px solid #0078d4' : '1px solid transparent',
                        fontSize: 13, cursor: 'pointer', flexShrink: 0,
                    }}>
                        {t.name}
                        <span style={{ color: '#969696', fontSize: 16, lineHeight: 1 }}>×</span>
                    </div>
                ))}
            </div>

            {/* Code */}
            <div style={{ flex: 1, overflow: 'auto', display: 'flex' }}>
                {/* Line numbers */}
                <div style={{ width: 50, flexShrink: 0, background: '#1e1e1e', paddingTop: 10, textAlign: 'right', paddingRight: 12 }}>
                    {CODE_LINES.map((_, i) => (
                        <div key={i} style={{ height: 20, lineHeight: '20px', color: '#6e7681', fontSize: 13 }}>{i + 1}</div>
                    ))}
                </div>
                {/* Code content */}
                <div style={{ flex: 1, paddingTop: 10, paddingLeft: 8, whiteSpace: 'pre' }}>
                    {CODE_LINES.map((line, i) => (
                        <div key={i} style={{ height: 20, lineHeight: '20px', fontSize: 13 }}>
                            {line.map(([text, type], j) => (
                                <span key={j} style={{ color: TOKEN_COLOR[type] }}>{text}</span>
                            ))}
                        </div>
                    ))}
                </div>
            </div>
        </div>
    )
}

// ─── Panel ────────────────────────────────────────────────────────

const PANEL_TABS = ['TERMINAL', 'PROBLEMS', 'OUTPUT', 'DEBUG CONSOLE']

const TERMINAL_LINES = [
    { text: 'aoikanariya@Mac vscode-layout-remake % ', color: '#4ec9b0', suffix: 'npm run dev', sc: '#cccccc' },
    { text: '', color: '#cccccc', suffix: '' },
    { text: '> vscode-layout-remake@0.1.0 dev', color: '#858585' },
    { text: '> next dev', color: '#858585' },
    { text: '', color: '#cccccc' },
    { text: '  ▲ Next.js 16', color: '#cccccc' },
    { text: '  - Local:   http://localhost:3000', color: '#cccccc' },
    { text: '', color: '#cccccc' },
    { text: ' ✓ Starting...', color: '#4ec9b0' },
    { text: ' ✓ Ready in 1.3s', color: '#4ec9b0' },
    { text: '', color: '#cccccc' },
    { text: 'aoikanariya@Mac vscode-layout-remake % ', color: '#4ec9b0', suffix: '▌', sc: '#cccccc' },
]

function Panel() {
    return (
        <div style={{ width: '100%', height: '100%', background: '#1e1e1e', display: 'flex', flexDirection: 'column', borderTop: '1px solid #3c3c3c' }}>
            {/* Panel tabs */}
            <div style={{ display: 'flex', background: '#252526', flexShrink: 0, alignItems: 'center' }}>
                {PANEL_TABS.map((t, i) => (
                    <div key={t} style={{
                        padding: '0 16px', height: 35, display: 'flex', alignItems: 'center',
                        fontSize: 12, cursor: 'pointer',
                        color: i === 0 ? '#cccccc' : '#969696',
                        borderBottom: i === 0 ? '1px solid #cccccc' : '1px solid transparent',
                    }}>
                        {t}
                    </div>
                ))}
            </div>
            {/* Terminal output */}
            <div style={{ flex: 1, overflow: 'auto', padding: '8px 12px' }}>
                {TERMINAL_LINES.map((l, i) => (
                    <div key={i} style={{ height: 20, lineHeight: '20px', fontSize: 13, fontFamily: FONT, whiteSpace: 'pre' }}>
                        <span style={{ color: l.color }}>{l.text}</span>
                        {'suffix' in l && <span style={{ color: (l as {sc?: string}).sc ?? '#cccccc' }}>{(l as {suffix: string}).suffix}</span>}
                    </div>
                ))}
            </div>
        </div>
    )
}

// ─── Secondary sidebar ────────────────────────────────────────────

const OUTLINE_ITEMS = [
    { name: 'WorkbenchLayout()',  depth: 0, kind: 'function' },
    { name: 'TitleBar()',         depth: 1, kind: 'function' },
    { name: 'ActivityBar()',      depth: 1, kind: 'function' },
    { name: 'ACT_ICONS',         depth: 2, kind: 'const'    },
    { name: 'Sidebar()',          depth: 1, kind: 'function' },
    { name: 'FILE_TREE',         depth: 2, kind: 'const'    },
    { name: 'EditorArea()',       depth: 1, kind: 'function' },
    { name: 'TABS',              depth: 2, kind: 'const'    },
    { name: 'CODE_LINES',        depth: 2, kind: 'const'    },
    { name: 'Panel()',            depth: 1, kind: 'function' },
    { name: 'SecondarySidebar()', depth: 1, kind: 'function' },
    { name: 'StatusBar()',        depth: 1, kind: 'function' },
]

const KIND_COLOR: Record<string, string> = {
    function: '#dcdcaa',
    const:    '#9cdcfe',
}

function SecondarySidebar() {
    return (
        <div style={{ width: '100%', height: '100%', background: '#252526', display: 'flex', flexDirection: 'column', borderLeft: '1px solid #3c3c3c' }}>
            <div style={{ padding: '10px 12px 6px', fontSize: 11, fontWeight: 700, color: '#bbbbbb', letterSpacing: '0.08em', flexShrink: 0 }}>
                OUTLINE
            </div>
            <div style={{ flex: 1, overflowY: 'auto', overflowX: 'hidden' }}>
                {OUTLINE_ITEMS.map((item, i) => (
                    <div
                        key={i}
                        style={{
                            display: 'flex', alignItems: 'center', gap: 6,
                            paddingLeft: 12 + item.depth * 14,
                            height: 22, cursor: 'pointer',
                            whiteSpace: 'nowrap', overflow: 'hidden',
                        }}
                    >
                        <span style={{ fontSize: 10, color: KIND_COLOR[item.kind] ?? '#cccccc' }}>●</span>
                        <span style={{ fontSize: 13, color: '#cccccc' }}>{item.name}</span>
                    </div>
                ))}
            </div>
        </div>
    )
}

// ─── Status bar ───────────────────────────────────────────────────

function StatusBar() {
    return (
        <div style={{ height: 22, background: '#007acc', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 8px', flexShrink: 0, userSelect: 'none' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, color: 'white', fontSize: 12 }}>
                <span>⎇ main</span>
                <span>⚠ 0  ⊘ 0</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, color: 'white', fontSize: 12 }}>
                <span>TypeScript</span>
                <span>Ln 9, Col 1</span>
                <span>UTF-8</span>
                <span>LF</span>
            </div>
        </div>
    )
}
