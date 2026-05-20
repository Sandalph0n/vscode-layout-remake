// This module manages a global registry of panel renderers keyed by view IDs.
// It supports runtime registration and retrieval of renderers, with special handling
// to persist the registry across module reloads during development (HMR).
// Note: The registry exists only at runtime and is separate between server and client in SSR setups.

import type React from "react"



export type RendererProps = { nodeId: string; path: number[]; viewId: string }
// Registered renderers are React components so React can track them across Fast Refresh updates.
export type PanelRenderer = React.ComponentType<RendererProps>;

type RendererOwner = symbol;
type RegistryEntry = {
    owner: RendererOwner;
    renderer: PanelRenderer;
};
type RegistryMap = Map<string, RegistryEntry>;
type RegistryListener = () => void;
type RegistryStore = {
    entries: RegistryMap;
    listeners: Set<RegistryListener>;
    version: number;
};

// Accesses a global variable on globalThis to store the registry and maintain it across HMR updates.
// __WORKBENCH_REGISTRY__ is a runtime-only global used to persist the registry instance during development.
// In SSR contexts (e.g. Next.js), this global is separate for each server/client environment.
const globalForWorkbench = globalThis as {
    __WORKBENCH_REGISTRY_STORE__?: RegistryStore;
};

// The store persists across HMR so registered view IDs survive, but it also exposes
// a versioned subscription that lets React rerender when a renderer is replaced.
const registryStore: RegistryStore =
    globalForWorkbench.__WORKBENCH_REGISTRY_STORE__ ?? {
        entries: new Map<string, RegistryEntry>(),
        listeners: new Set<RegistryListener>(),
        version: 0,
    };

// During development, assign the registry to the global variable to persist it across HMR updates.
// This ensures that the registry does not reset when modules reload.
if (process.env["NODE_ENV"] !== "production") {
    globalForWorkbench.__WORKBENCH_REGISTRY_STORE__ = registryStore;
}

function emitRegistryChange() {
    registryStore.version += 1;
    for (const listener of registryStore.listeners) {
        listener();
    }
}

// Registers a panel renderer function for a given viewId key.
// This enables dynamic lookup and rendering of panels by their view identifiers.
export function registerRenderer(
    viewId: string,
    renderer: PanelRenderer
) {
    const owner = Symbol(viewId);
    registryStore.entries.set(viewId, { owner, renderer });
    emitRegistryChange();
    return owner;
}

// Unregisters/removes the panel renderer for a given viewId from the registry.
// Useful for cleanup or replacing renderers dynamically.
export function unRegisterRenderer(viewId: string, owner?: RendererOwner) {
    const currentEntry = registryStore.entries.get(viewId);
    if (!currentEntry) return;
    if (owner && currentEntry.owner !== owner) return;

    registryStore.entries.delete(viewId);
    emitRegistryChange();
}

// Retrieves the panel renderer function associated with a given viewId.
// Returns undefined if no renderer is registered for that viewId.
export function getRenderer(viewId: string) {
    return registryStore.entries.get(viewId)?.renderer;
}

export function subscribeRendererRegistry(listener: RegistryListener) {
    registryStore.listeners.add(listener);
    return () => {
        registryStore.listeners.delete(listener);
    };
}

export function getRendererRegistryVersion() {
    return registryStore.version;
}
