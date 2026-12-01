import { COLORS, TYPE, type Color, type TextStyleName } from "./tokens";

const variables = new Map<Color, Variable>();

function toRgb(hex: string): RGB {
  const channel = (start: number) => parseInt(hex.slice(start, start + 2), 16) / 255;
  return { r: channel(1), g: channel(3), b: channel(5) };
}

export async function prepare(): Promise<void> {
  // Figma rejects any text change until its font has been loaded.
  const styles = new Set(Object.values(TYPE).map((type) => type.style));
  await Promise.all([...styles].map((style) => figma.loadFontAsync({ family: "Inter", style })));

  const collection = figma.variables.createVariableCollection("Job Tracker");
  for (const [name, hex] of Object.entries(COLORS) as [Color, string][]) {
    const variable = figma.variables.createVariable(`color/${name}`, collection, "COLOR");
    variable.setValueForMode(collection.defaultModeId, toRgb(hex));
    variables.set(name, variable);
  }
}

export function paint(color: Color): SolidPaint {
  const solid: SolidPaint = { type: "SOLID", color: toRgb(COLORS[color]) };
  const variable = variables.get(color);
  return variable ? figma.variables.setBoundVariableForPaint(solid, "color", variable) : solid;
}

// "Fill container" is only valid once the node is inside an auto-layout parent, so it is
// recorded here and applied by `layout` when the parent adopts the node.
const pendingFill = new Set<string>();

export function fill<T extends SceneNode>(node: T): T {
  pendingFill.add(node.id);
  return node;
}

export interface LayoutOptions {
  direction?: "VERTICAL" | "HORIZONTAL";
  gap?: number;
  padX?: number;
  padY?: number;
  /** Fixed width. Without it, the node hugs its content (or fills its parent). */
  width?: number;
  minHeight?: number;
  background?: Color;
  stroke?: Color;
  strokeWeight?: number;
  radius?: number;
  align?: "MIN" | "CENTER";
  justify?: "MIN" | "CENTER";
  wrap?: boolean;
}

type Container = FrameNode | ComponentNode;

const DEFAULTS = {
  direction: "VERTICAL",
  gap: 0,
  padX: 0,
  padY: 0,
  justify: "MIN",
  align: "MIN",
} as const;

function applyLayout(node: Container, given: LayoutOptions): void {
  const options = { ...DEFAULTS, ...given };
  node.layoutMode = options.direction;
  node.itemSpacing = options.gap;
  node.paddingLeft = node.paddingRight = options.padX;
  node.paddingTop = node.paddingBottom = options.padY;
  node.primaryAxisAlignItems = options.justify;
  node.counterAxisAlignItems = options.align;
  node.clipsContent = false;
  if (options.wrap) {
    node.layoutWrap = "WRAP";
    node.counterAxisSpacing = options.gap;
  }
}

function applyStyle(node: Container, options: LayoutOptions): void {
  node.fills = options.background ? [paint(options.background)] : [];
  if (options.stroke) {
    node.strokes = [paint(options.stroke)];
    node.strokeWeight = options.strokeWeight ?? 1;
  }
  node.cornerRadius = options.radius ?? 0;
}

function applySize(node: Container, options: LayoutOptions, children: SceneNode[]): void {
  // A parent that hugs can't have children that fill it: it needs a width of its own.
  const hasFill = children.some((child) => pendingFill.has(child.id));
  const needsWidth = options.width !== undefined || hasFill;
  if (needsWidth) node.resize(options.width ?? 320, 100);
  node.layoutSizingHorizontal = needsWidth ? "FIXED" : "HUG";
  node.layoutSizingVertical = "HUG";
  if (options.minHeight !== undefined) node.minHeight = options.minHeight;
}

export function layout<T extends Container>(
  node: T,
  name: string,
  options: LayoutOptions,
  children: SceneNode[],
): T {
  node.name = name;
  applyLayout(node, options);
  applyStyle(node, options);
  applySize(node, options, children);
  for (const child of children) {
    node.appendChild(child);
    if (pendingFill.delete(child.id) && "layoutSizingHorizontal" in child) {
      child.layoutSizingHorizontal = "FILL";
    }
  }
  return node;
}

export function box(name: string, options: LayoutOptions, children: SceneNode[] = []): FrameNode {
  return layout(figma.createFrame(), name, options, children);
}

export function text(
  characters: string,
  style: TextStyleName = "body",
  color: Color = "text",
  name = characters,
): TextNode {
  const node = figma.createText();
  const type = TYPE[style];
  node.fontName = { family: "Inter", style: type.style };
  node.fontSize = type.size;
  node.lineHeight = { unit: "PIXELS", value: type.line };
  node.fills = [paint(color)];
  node.characters = characters;
  node.name = name;
  return node;
}

/** Text that takes the width of its parent and wraps. */
export function paragraph(
  characters: string,
  style: TextStyleName = "body",
  color: Color = "text",
  name = characters,
): TextNode {
  const node = text(characters, style, color, name);
  node.textAutoResize = "HEIGHT";
  return fill(node);
}
