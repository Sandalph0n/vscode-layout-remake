'use client'

import { useRef, useState, useEffect } from 'react'
import { WorkbenchComponent } from '@/lib/vscode-layout-remake/react/workbench'
import type { WorkbenchHandle } from '@/lib/vscode-layout-remake/react/workbench'
import type { ISerializedGrid } from '@/lib/vscode-layout-remake/grid'
import { PaneCompositeComponent } from '@/lib/vscode-layout-remake/react/pane'
import type { IPaneConfig } from '@/lib/vscode-layout-remake/pane'

// ─── Constants ────────────────────────────────────────────────────

const STORAGE_KEY = 'workbench-demo-layout'
const FONT = '"Consolas", "Courier New", monospace'
const SASH = { hitArea: 8, visualSize: 1, hoverVisualSize: 3, color: '#3c3c3c', hoverColor: '#0078d4' }

// ─── ActivityBar ──────────────────────────────────────────────────

const AB_ICONS = [
    { id: 'explorer', icon: '⎇', label: 'Explorer' },
    { id: 'search', icon: '⌕', label: 'Search' },
    { id: 'git', icon: '⑂', label: 'Source Control' },
    { id: 'extensions', icon: '⊞', label: 'Extensions' },
]

function ActivityBar({ wb }: { wb: React.RefObject<WorkbenchHandle | null> }) {
    const [active, setActive] = useState('explorer')

    function handleClick(id: string) {
        if (active === id) {
            wb.current?.toggleSidebar()
        } else {
            setActive(id)
        }
    }

    return (
        <div style={{
            width: '100%', height: '100%',
            background: '#333333',
            display: 'flex', flexDirection: 'column',
            alignItems: 'center',
        }}>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: '100%', paddingTop: 4 }}>
                {AB_ICONS.map(({ id, icon, label }) => (
                    <button
                        key={id}
                        title={label}
                        onClick={() => handleClick(id)}
                        style={{
                            width: 48, height: 48,
                            background: 'none', border: 'none', cursor: 'pointer',
                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                            fontSize: 22, color: active === id ? '#ffffff' : '#858585',
                            borderLeft: active === id ? '2px solid #ffffff' : '2px solid transparent',
                        }}
                    >
                        {icon}
                    </button>
                ))}
            </div>
            <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', alignItems: 'center', paddingBottom: 8 }}>
                {[{ icon: '⊙', label: 'Accounts' }, { icon: '⚙', label: 'Settings' }].map(({ icon, label }) => (
                    <button key={label} title={label} style={{
                        width: 48, height: 48, background: 'none', border: 'none', cursor: 'pointer',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        fontSize: 20, color: '#858585', borderLeft: '2px solid transparent',
                    }}>
                        {icon}
                    </button>
                ))}
            </div>
        </div>
    )
}

// ─── Sidebar ──────────────────────────────────────────────────────

const SIDEBAR_PANES: IPaneConfig[] = [
    {
        title: 'Explorer',
        defaultSize: 300,
        minimumBodySize: 60,
        children: (
            <div style={{ height: '100%', overflow: 'auto' }}>
                <div style={{
                    height: 1200,
                    margin: 8,
                    borderRadius: 4,
                    background: 'linear-gradient(to bottom, #0078d4 0%, #6f42c1 40%, #252526 100%)',
                }} />
            </div>
        ),
    },
    {
        title: 'Outline',
        defaultSize: 180,
        minimumBodySize: 60,
        defaultCollapsed: false,
        children: (
            <div style={{ padding: 12, color: '#858585', fontSize: 12, fontFamily: FONT }}>
                No symbols found.
            </div>
        ),
    },
]

// ─── Editor ───────────────────────────────────────────────────────

function Editor() {
    return (
        <div style={{
            width: '100%', height: '100%',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            background: '#1e1e1e', color: '#3c3c3c', fontSize: 64, fontWeight: 700,
        }}>
            Editor
        </div>
    )
}

// ─── Panel ────────────────────────────────────────────────────────

function Panel() {
    return (
        <div style={{
            width: '100%', height: '100%',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            background: '#181818', color: '#3c3c3c', fontSize: 64, fontWeight: 700,
            borderTop: '1px solid #3c3c3c',
        }}>
            Panel
        </div>
    )
}

// ─── Secondary Sidebar ────────────────────────────────────────────

function SecondarySidebar() {
    return (
        <div style={{
            width: '100%', height: '100%', background: '#252526',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            borderLeft: '1px solid #3c3c3c',
            color: '#3c3c3c', fontSize: 48, fontWeight: 700,
        }}>
            Secondary
        </div>
    )
}

// ─── StatusBar ────────────────────────────────────────────────────

function StatusBar({ wb }: { wb: React.RefObject<WorkbenchHandle | null> }) {
    return (
        <div style={{
            width: '100%', height: '100%', background: '#007acc',
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            fontSize: 12, fontFamily: FONT, color: '#ffffff', padding: '0 8px',
        }}>
            <div style={{ display: 'flex', gap: 12 }}>
                <span>⎇ main</span>
            </div>

            <div style={{ display: 'flex', gap: 4 }}>
                {[
                    { label: 'Sidebar', action: () => wb.current?.toggleSidebar() },
                    { label: 'Panel', action: () => wb.current?.togglePanel() },
                    { label: 'Secondary', action: () => wb.current?.toggleSecondarySidebar() },
                ].map(({ label, action }) => (
                    <button key={label} onClick={action} style={{
                        background: 'rgba(255,255,255,0.15)', border: 'none', cursor: 'pointer',
                        color: '#ffffff', fontSize: 11, fontFamily: FONT, padding: '1px 8px', borderRadius: 2,
                    }}>
                        {label}
                    </button>
                ))}
            </div>

            <div style={{ display: 'flex', gap: 16 }}>
                <span>TypeScript</span>
                <span>UTF-8</span>
            </div>
        </div>
    )
}

// ─── Page ─────────────────────────────────────────────────────────

export default function WorkbenchDemoPage() {
    const wbRef = useRef<WorkbenchHandle>(null)

    const [initialLayout, setInitialLayout] = useState<ISerializedGrid | undefined>(undefined)
    const [ready, setReady] = useState(false)

    useEffect(() => {
        const id = window.setTimeout(() => {
            const saved = localStorage.getItem(STORAGE_KEY)
            let parsed: ISerializedGrid | undefined
            try { if (saved) parsed = JSON.parse(saved) } catch { }
            setInitialLayout(parsed)
            setReady(true)
        })
        return () => window.clearTimeout(id)
    }, [])

    useEffect(() => {
        function handleUnload() {
            const json = wbRef.current?.serialize()
            if (json) localStorage.setItem(STORAGE_KEY, JSON.stringify(json))
        }
        window.addEventListener('beforeunload', handleUnload)
        return () => window.removeEventListener('beforeunload', handleUnload)
    }, [])

    if (!ready) return null

    return (
        <div style={{ width: '100vw', height: '100vh', overflow: 'hidden' }}>
            <WorkbenchComponent
                ref={wbRef}
                sashConfig={SASH}
                initialLayout={initialLayout}
                defaultSidebarWidth={240}
                defaultPanelHeight={200}
                defaultSecondarySidebarWidth={220}
                defaultSecondarySidebarVisible={false}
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
