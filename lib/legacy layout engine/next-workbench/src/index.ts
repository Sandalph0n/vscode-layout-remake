
// Public API surface
export type {
  Direction,
  NodeId,
  LayoutNode,
  SplitNode,
  LeafNode,
  NodePath,
  ResizeRequest,
  WorkbenchAppearance,
} from "./engine/types";

export { createSplit, createLeaf } from "./engine/createNode";
export { initialLayout } from "./engine/initialLayout";

export {
  applyResize,
  enforceMinSize,
  enforceMaxSize,
} from "./engine/resize";


export {
  collapseSplit,
  expandSplit,
  toggleCollapseSplit,
  hideSplit,
  showSplit,
  toggleVisibleSplit,
} from "./engine/collapse";

export {
  createLayoutInstance,
} from "./hooks/LayoutContext";

export { Workbench, DEFAULT_APPEARANCE } from "./renderer/Workbench";

export {
  registerRenderer,
  unRegisterRenderer,
  getRenderer,
  type PanelRenderer,
  type RendererProps,
} from "./register/register";
