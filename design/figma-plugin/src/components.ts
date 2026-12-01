import { fill, box, layout, paragraph, text, type LayoutOptions } from "./primitives";
import { TOUCH_TARGET, type Color } from "./tokens";

// Same closed sets as the API (see CONTEXT.md). Text always names the status:
// color alone would be invisible to a colorblind User.
const STATUS_COLORS = {
  Applied: ["blueSoft", "blueText"],
  Interviewing: ["violetSoft", "violetText"],
  Offer: ["amberSoft", "amberText"],
  Accepted: ["greenSoft", "greenText"],
  Rejected: ["dangerSoft", "redText"],
  Withdrawn: ["graySoft", "grayText"],
  Scheduled: ["blueSoft", "blueText"],
  Completed: ["greenSoft", "greenText"],
  Cancelled: ["graySoft", "grayText"],
} as const satisfies Record<string, readonly [Color, Color]>;
export type Status = keyof typeof STATUS_COLORS;

const BUTTON_STYLES = {
  Primary: { background: "primary", color: "onPrimary" },
  Secondary: { background: "surface", color: "text", stroke: "border" },
  Danger: { background: "surface", color: "danger", stroke: "danger" },
  Ghost: { color: "primary" },
  "Primary focus": { background: "primary", color: "onPrimary", stroke: "focus", strokeWeight: 3 },
} satisfies Record<string, LayoutOptions & { color: Color }>;
export type ButtonKind = keyof typeof BUTTON_STYLES;

const FIELD_STYLES = {
  Default: { stroke: "border", strokeWeight: 1, help: "muted" },
  Focus: { stroke: "primary", strokeWeight: 3, help: "muted" },
  Error: { stroke: "danger", strokeWeight: 2, help: "danger" },
} satisfies Record<string, { stroke: Color; strokeWeight: number; help: Color }>;
export type FieldState = keyof typeof FIELD_STYLES;

const registry = new Map<string, ComponentNode>();

function register(key: string, options: LayoutOptions, children: SceneNode[]): ComponentNode {
  const component = layout(figma.createComponent(), key, options, children);
  registry.set(key, component);
  return component;
}

function variants(name: string, components: ComponentNode[]): ComponentSetNode {
  const set = figma.combineAsVariants(components, figma.currentPage);
  set.name = name;
  set.layoutMode = "VERTICAL";
  set.primaryAxisSizingMode = set.counterAxisSizingMode = "AUTO";
  set.itemSpacing = 24;
  set.paddingLeft = set.paddingRight = set.paddingTop = set.paddingBottom = 24;
  return set;
}

function keys<T extends object>(value: T): (keyof T & string)[] {
  return Object.keys(value) as (keyof T & string)[];
}

function buildBadge(status: Status): ComponentNode {
  const [background, color] = STATUS_COLORS[status];
  return register(`Status=${status}`, { padX: 10, padY: 4, radius: 14, background }, [
    text(status, "label", color, "Label"),
  ]);
}

function buildButton(kind: ButtonKind): ComponentNode {
  const given: LayoutOptions & { color: Color } = BUTTON_STYLES[kind];
  const options: LayoutOptions = {
    ...given,
    direction: "HORIZONTAL",
    padX: 16,
    padY: 12,
    radius: 8,
    justify: "CENTER",
    align: "CENTER",
    minHeight: TOUCH_TARGET,
  };
  return register(`Kind=${kind}`, options, [text("Label", "strong", given.color, "Label")]);
}

function buildField(state: FieldState): ComponentNode {
  const style: { stroke: Color; strokeWeight: number; help: Color } = FIELD_STYLES[state];
  const control = box(
    "Control",
    {
      direction: "HORIZONTAL",
      padX: 12,
      padY: 12,
      radius: 8,
      background: "surface",
      stroke: style.stroke,
      strokeWeight: style.strokeWeight,
      minHeight: TOUCH_TARGET,
    },
    [paragraph("Value", "body", "text", "Value")],
  );
  return register(`State=${state}`, { gap: 6, width: 358 }, [
    paragraph("Label", "label", "text", "Label"),
    fill(control),
    paragraph("Help text", "small", style.help, "Help"),
  ]);
}

function buildCard(): ComponentNode {
  return register(
    "Application card",
    { gap: 8, padX: 16, padY: 16, radius: 12, background: "surface", stroke: "divider", width: 358 },
    [
      badge("Applied"),
      paragraph("Position", "strong", "text", "Position"),
      paragraph("Company", "body", "muted", "Company"),
      paragraph("Next interview", "label", "text", "Next"),
    ],
  );
}

/** Creates the components on the current page. Runs before any screen is built. */
export function buildComponents(): void {
  const sets: SceneNode[] = [
    variants("Badge", keys(STATUS_COLORS).map(buildBadge)),
    variants("Button", keys(BUTTON_STYLES).map(buildButton)),
    variants("Field", keys(FIELD_STYLES).map(buildField)),
    buildCard(),
  ];
  let x = 0;
  for (const set of sets) {
    set.x = x;
    set.y = 0;
    x += set.width + 80;
  }
}

function instance(key: string): InstanceNode {
  const component = registry.get(key);
  if (!component) throw new Error(`Component not built: ${key}`);
  return component.createInstance();
}

function findChild(node: InstanceNode, name: string): SceneNode {
  const child = node.findOne((candidate) => candidate.name === name);
  if (!child) throw new Error(`"${name}" not found in ${node.name}`);
  return child;
}

function setText(node: InstanceNode, name: string, characters: string): void {
  (findChild(node, name) as TextNode).characters = characters;
}

export function badge(status: Status): InstanceNode {
  const node = instance(`Status=${status}`);
  node.name = "Badge";
  return node;
}

export function button(label: string, kind: ButtonKind = "Primary"): InstanceNode {
  const node = instance(`Kind=${kind}`);
  node.name = `Button / ${label}`;
  setText(node, "Label", label);
  return node;
}

export function field(
  label: string,
  value: string,
  help = "",
  state: FieldState = "Default",
): InstanceNode {
  const node = instance(`State=${state}`);
  node.name = `Field / ${label}`;
  setText(node, "Label", label);
  setText(node, "Value", value);
  if (help) setText(node, "Help", help);
  else findChild(node, "Help").visible = false;
  return fill(node);
}

export interface Application {
  position: string;
  company: string;
  status: Status;
  next?: string;
}

export function card(application: Application): InstanceNode {
  const node = instance("Application card");
  node.name = `Card / ${application.company}`;
  setText(node, "Position", application.position);
  setText(node, "Company", application.company);
  if (application.next) setText(node, "Next", `Next interview: ${application.next}`);
  else findChild(node, "Next").visible = false;
  (findChild(node, "Badge") as InstanceNode).setProperties({ Status: application.status });
  return node;
}
