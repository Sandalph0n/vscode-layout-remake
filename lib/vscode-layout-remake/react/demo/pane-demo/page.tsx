'use client'

import { PaneCompositeComponent } from '@/lib/vscode-layout-remake/react/pane'
import type { IPaneConfig } from '@/lib/vscode-layout-remake/pane'

// ─── Config ───────────────────────────────────────────────────────

const SASH = { hitArea: 8, visualSize: 1, hoverVisualSize: 3, color: '#3c3c3c', hoverColor: '#0078d4' }
const FONT = '"Consolas", "Courier New", monospace'

// ─── Mock content helpers ─────────────────────────────────────────

function Row({
    indent = 0, icon, name, dim, dirty,
}: {
    indent?: number; icon?: string; name: string; dim?: string; dirty?: boolean
}) {
    return (
        <div style={{
            display: 'flex', alignItems: 'center', gap: 5,
            height: 22, paddingLeft: 8 + indent * 14,
            fontSize: 13, color: dirty ? '#e2c08d' : '#cccccc', fontFamily: FONT,
            cursor: 'default', flexShrink: 0,
        }}>
            <span style={{ fontSize: 10, color: '#6b9fe4', width: 12, flexShrink: 0 }}>{icon ?? ''}</span>
            <span style={{ flexShrink: 0 }}>{name}</span>
            {dirty && <span style={{ color: '#e2c08d', fontSize: 9 }}>●</span>}
            {dim && <span style={{ color: '#555', fontSize: 11, marginLeft: 4 }}>{dim}</span>}
        </div>
    )
}

function Section({ label }: { label: string }) {
    return (
        <div style={{
            height: 20, paddingLeft: 8,
            fontSize: 11, fontWeight: 700, letterSpacing: '0.04em',
            color: '#555', fontFamily: FONT, display: 'flex', alignItems: 'center',
            marginTop: 6,
        }}>
            {label}
        </div>
    )
}

// ─── Pane content ─────────────────────────────────────────────────

const openEditorsContent = (
    <div>
        <Section label="vscode-layout-remake" />
        <Row icon="◆" name="page.tsx"                    dirty indent={1} dim="pane-demo" />
        <Row icon="◆" name="PaneCompositeComponent.tsx"  dirty indent={1} dim="pane" />
        <Row icon="◆" name="splitview.ts"                      indent={1} />
        <Row icon="◆" name="gridview.ts"                       indent={1} />
        <Row icon="◆" name="grid.ts"                           indent={1} />
        <Row icon="◆" name="SashComponent.tsx"                 indent={1} />
        <Row icon="◆" name="layoutUtils.ts"                    indent={1} />
    </div>
)

const explorerContent = (
    <div>
        <Row icon="▾" name="app"                          indent={0} />
        <Row icon="▸" name="grid-demo"                    indent={1} />
        <Row icon="▾" name="pane-demo"                    indent={1} />
        <Row       name="page.tsx"              dirty      indent={2} />
        <Row icon="▸" name="split-view-demo"              indent={1} />
        <Row icon="▸" name="vscode-demo"                  indent={1} />
        <Row       name="layout.tsx"                       indent={1} />
        <Row       name="page.tsx"                         indent={1} />
        <Row icon="▾" name="lib"                          indent={0} />
        <Row icon="▾" name="vscode-layout-remake"         indent={1} />
        <Row icon="▾" name="grid"                         indent={2} />
        <Row       name="grid.ts"                          indent={3} />
        <Row       name="gridview.ts"                      indent={3} />
        <Row       name="serializableGrid.ts"              indent={3} />
        <Row       name="type.ts"                          indent={3} />
        <Row       name="index.ts"                         indent={3} />
        <Row icon="▾" name="pane"                         indent={2} />
        <Row       name="PaneCompositeComponent.tsx" dirty indent={3} />
        <Row       name="type.ts"                          indent={3} />
        <Row       name="index.ts"                         indent={3} />
        <Row icon="▾" name="splitview"                    indent={2} />
        <Row       name="splitview.ts"                     indent={3} />
        <Row       name="type.ts"                          indent={3} />
        <Row       name="index.ts"                         indent={3} />
        <Row       name="GridViewComponent.tsx"            indent={2} />
        <Row       name="SashComponent.tsx"                indent={2} />
        <Row       name="layoutUtils.ts"                   indent={2} />
        <Row       name="package.json"                     indent={0} />
        <Row       name="tsconfig.json"                    indent={0} />
    </div>
)

const outlineContent = (
    <div>
        <Row icon="⬡" name="PaneDemoPage"               indent={0} />
        <Row icon="⊞" name="SASH"                       indent={1} />
        <Row icon="⊞" name="FONT"                       indent={1} />
        <Row icon="⊞" name="PANES"                      indent={1} />
        <Row icon="ƒ" name="Row"                        indent={1} />
        <Row icon="ƒ" name="Section"                    indent={1} />
        <Row icon="⬡" name="PaneCompositeComponent"     indent={0} />
        <Row icon="⊞" name="HEADER_H"                   indent={1} />
        <Row icon="⊞" name="PaneRect"                   indent={1} />
        <Row icon="⊞" name="Props"                      indent={1} />
        <Row icon="ƒ" name="toggleCollapse"             indent={1} />
        <Row icon="⊞" name="sashEnabled"                indent={1} />
        <Row icon="⬡" name="BranchNode"                 indent={0} />
        <Row icon="ƒ" name="addChild"                   indent={1} />
        <Row icon="ƒ" name="removeChild"                indent={1} />
        <Row icon="ƒ" name="startSashDrag"              indent={1} />
        <Row icon="ƒ" name="isSashEnabled"              indent={1} />
    </div>
)

const timelineContent = (
    <div>
        <Section label="Today" />
        <Row icon="○" name="Fix sash drift in layout()"  dim="4 min ago"  indent={1} />
        <Row icon="○" name="Add PaneCompositeComponent"  dim="18 min ago" indent={1} />
        <Row icon="○" name="Add Grid + SerializableGrid" dim="1 hr ago"   indent={1} />
        <Row icon="○" name="Add GridView layer"          dim="2 hr ago"   indent={1} />
        <Section label="Yesterday" />
        <Row icon="○" name="Add GridViewComponent"       dim="14 hr ago"  indent={1} />
        <Row icon="○" name="Fix isSashEnabled logic"     dim="16 hr ago"  indent={1} />
        <Row icon="○" name="Add SplitView snap support"  dim="19 hr ago"  indent={1} />
        <Row icon="○" name="Add SashComponent"           dim="22 hr ago"  indent={1} />
        <Section label="2 days ago" />
        <Row icon="○" name="Initial SplitView port"      dim="2 days ago" indent={1} />
        <Row icon="○" name="Project scaffold"            dim="2 days ago" indent={1} />
    </div>
)

// ─── Pane definitions ─────────────────────────────────────────────

const PANES: IPaneConfig[] = [
    {
        title: 'Open Editors',
        defaultSize: 176,
        minimumBodySize: 44,
        children: openEditorsContent,
    },
    {
        title: 'Explorer',
        defaultSize: 264,
        minimumBodySize: 60,
        children: explorerContent,
    },
    {
        title: 'Outline',
        defaultSize: 176,
        minimumBodySize: 60,
        children: outlineContent,
    },
    {
        title: 'Timeline',
        defaultSize: 220,
        minimumBodySize: 60,
        children: timelineContent,
    },
]

// ─── Page ─────────────────────────────────────────────────────────

export default function PaneDemoPage() {
    return (
        <div style={{
            display: 'flex', flexDirection: 'column',
            height: '100vh',
            background: '#1e1e1e', color: 'white', fontFamily: FONT,
        }}>

            {/* Title bar */}
            <div style={{
                padding: '10px 20px', borderBottom: '1px solid #3c3c3c',
                flexShrink: 0, display: 'flex', alignItems: 'baseline', gap: 16,
            }}>
                <span style={{ fontSize: 13, fontWeight: 600 }}>Pane Demo</span>
                <span style={{ fontSize: 12, color: '#858585' }}>
                    PaneCompositeComponent · click header to collapse · drag sash to resize
                </span>
            </div>

            {/* Main layout */}
            <div style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>

                {/* Sidebar with 4 panes */}
                <div style={{ width: 260, borderRight: '1px solid #3c3c3c', flexShrink: 0 }}>
                    <PaneCompositeComponent panes={PANES} sashConfig={SASH} />
                </div>

                {/* Editor area placeholder */}
                <div style={{
                    flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center',
                    color: '#3c3c3c', fontSize: 13,
                }}>
                    ← click a pane header to collapse / drag a sash to resize
                </div>

            </div>
        </div>
    )
}
