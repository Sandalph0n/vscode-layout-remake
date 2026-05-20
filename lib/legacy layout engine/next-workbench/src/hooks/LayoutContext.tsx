'use client';

import React, { createContext, useContext, useState } from "react";
import { LayoutNode } from "../engine/types";
import { initialLayout } from "../engine/initialLayout";


export type LayoutContextValue = {
    layout: LayoutNode;
    setLayout: React.Dispatch<React.SetStateAction<LayoutNode>>;
    
};


export type LayoutInstance = {
    /** The underlying React context for this layout instance (exposed for advanced use). */
    Context: React.Context<LayoutContextValue | null>;
    /** Provider that owns the layout state for this instance. */
    Provider: React.FC<{ children: React.ReactNode }>;
    /** Hook to access the layout state for this instance. */
    useLayout: () => LayoutContextValue;
};

/**
 * Factory for creating an isolated layout context instance.
 *
 * Call this at module scope (not inside a React render) to avoid creating a new context each render.
 */
export function createLayoutInstance(options?: { initialLayout?: LayoutNode }): LayoutInstance {
    const Ctx = createContext<LayoutContextValue | null>(null);


    function Provider({ children }: { children: React.ReactNode }) {
        const [layout, setLayout] = useState<LayoutNode>(()=> {
            return options?.initialLayout ?? initialLayout;
        });

        return <Ctx.Provider value={{ layout, setLayout }}>{children}</Ctx.Provider>;
    }

    function useLayout(): LayoutContextValue {
        const value = useContext(Ctx);
        if (!value) {
            throw new Error("useLayout must be used within its matching Layout Provider");
        }
        return value;
    }

    return {
        Context: Ctx,
        Provider,
        useLayout,
    };
}

