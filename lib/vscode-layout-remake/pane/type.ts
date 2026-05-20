import type React from 'react'

export interface IPaneConfig {
    title: string
    children: React.ReactNode
    defaultSize?: number        // initial body size in px (default 150)
    minimumBodySize?: number    // min body height when expanded (default 60)
    maximumBodySize?: number    // max body height when expanded (default Infinity)
    defaultCollapsed?: boolean
}
