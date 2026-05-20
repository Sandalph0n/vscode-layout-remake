import { SplitViewComponent } from '@/lib/vscode-layout-remake/react/splitview/SplitViewComponent'
import { Orientation } from '@/lib/vscode-layout-remake/splitview'

const SNAP_COLOR = '#2d3a2d'   // xanh lá nhạt — snap enabled
const NO_SNAP_COLOR = '#1e1e1e' // xám tối — no snap

export default function SplitViewDemoPage() {
    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 24, padding: 24, height: '100vh', background: '#141414', color: 'white', boxSizing: 'border-box' }}>
            <h1 style={{ fontSize: 16, fontWeight: 600, flexShrink: 0, margin: 0 }}>SplitView Demo</h1>

            {/* Horizontal — 5 panes */}
            <section style={{ display: 'flex', flexDirection: 'column', gap: 8, flex: 1, minHeight: 0 }}>
                <p style={{ fontSize: 12, color: '#888', margin: 0, flexShrink: 0 }}>
                    Horizontal — 5 panes · <span style={{ color: '#6a9955' }}>■</span> snap &nbsp;
                    <span style={{ color: '#888' }}>■</span> no snap
                </p>
                <div style={{ flex: 1, minHeight: 0 }}>
                    <SplitViewComponent
                        orientation={Orientation.HORIZONTAL}
                        views={[
                            { initialSize: 120, minimumSize: 60, snap: true,  children: <Pane label="H1" snap color={SNAP_COLOR} /> },
                            { initialSize: 120, minimumSize: 60, snap: true,  children: <Pane label="H2" snap color={SNAP_COLOR} /> },
                            { initialSize: 300, minimumSize: 80,              children: <Pane label="H3 (center)" color={NO_SNAP_COLOR} /> },
                            { initialSize: 120, minimumSize: 60, snap: true,  children: <Pane label="H4" snap color={SNAP_COLOR} /> },
                            { initialSize: 120, minimumSize: 60, snap: true,  children: <Pane label="H5" snap color={SNAP_COLOR} /> },
                        ]}
                    />
                </div>
            </section>

            {/* Vertical — 5 panes */}
            <section style={{ display: 'flex', flexDirection: 'column', gap: 8, flexShrink: 0, height: 340 }}>
                <p style={{ fontSize: 12, color: '#888', margin: 0 }}>
                    Vertical — 5 panes · <span style={{ color: '#6a9955' }}>■</span> snap &nbsp;
                    <span style={{ color: '#888' }}>■</span> no snap
                </p>
                <div style={{ flex: 1, minHeight: 0 }}>
                    <SplitViewComponent
                        orientation={Orientation.VERTICAL}
                        views={[
                            { initialSize: 50, minimumSize: 30, snap: true,  children: <Pane label="V1" snap color={SNAP_COLOR} /> },
                            { initialSize: 50, minimumSize: 30, snap: true,  children: <Pane label="V2" snap color={SNAP_COLOR} /> },
                            { initialSize: 100, minimumSize: 50,             children: <Pane label="V3 (center)" color={NO_SNAP_COLOR} /> },
                            { initialSize: 50, minimumSize: 30, snap: true,  children: <Pane label="V4" snap color={SNAP_COLOR} /> },
                            { initialSize: 50, minimumSize: 30, snap: true,  children: <Pane label="V5" snap color={SNAP_COLOR} /> },
                        ]}
                    />
                </div>
            </section>
        </div>
    )
}

function Pane({ label, color, snap }: { label: string; color: string; snap?: boolean }) {
    return (
        <div style={{
            background: color,
            width: '100%',
            height: '100%',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 4,
            border: '1px solid #3c3c3c',
            boxSizing: 'border-box',
        }}>
            <span style={{ fontSize: 13, color: '#cccccc' }}>{label}</span>
            {snap && <span style={{ fontSize: 10, color: '#6a9955' }}>snap</span>}
        </div>
    )
}
