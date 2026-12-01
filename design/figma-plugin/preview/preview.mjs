// Runs the built plugin against a small fake of the Figma API and writes dist/preview.html.
// It catches broken scripts and accessibility regressions without opening Figma, but it
// approximates the layout with flexbox: Figma itself has the last word.
import { readFileSync, writeFileSync } from "node:fs";
import vm from "node:vm";

const dist = new URL("../dist/", import.meta.url);
const errors = [];
const loadedFonts = new Set();
let nextId = 0;

class Node {
  constructor(type) {
    this.id = String(++nextId);
    this.children = [];
    Object.assign(this, { type, name: type, visible: true, x: 0, y: 0, width: 100, height: 100 });
    Object.assign(this, { fills: [], strokes: [], _sizing: "HUG" });
    if (type === "TEXT") this.fontName = { family: "Inter", style: "Regular" };
  }
  appendChild(child) {
    if (child.parent) child.parent.children = child.parent.children.filter((c) => c !== child);
    child.parent = this;
    this.children.push(child);
  }
  resize(width, height) {
    Object.assign(this, { width, height, _sizing: "FIXED" });
  }
  findOne(test) {
    for (const child of this.children) {
      const found = test(child) ? child : child.findOne(test);
      if (found) return found;
    }
    return null;
  }
  get layoutSizingHorizontal() {
    return this._sizing;
  }
  set layoutSizingHorizontal(value) {
    const parentHugs = !this.parent?.layoutMode || this.parent._sizing === "HUG";
    if (value === "FILL" && parentHugs) throw new Error(`FILL in a hugging parent: ${this.name}`);
    this._sizing = value;
  }
  get characters() {
    return this._characters;
  }
  set characters(value) {
    const { style } = this.fontName;
    if (!loadedFonts.has(style)) throw new Error(`Font not loaded: ${style}`);
    this._characters = value;
  }
  clone(type = this.type) {
    const { id, parent, children, ...rest } = this;
    const copy = Object.assign(new Node(type), rest, { type });
    for (const child of children) {
      const childCopy = child.clone();
      childCopy.parent = copy;
      copy.children.push(childCopy);
    }
    return copy;
  }
  createInstance() {
    const copy = this.clone("INSTANCE");
    copy.main = this;
    page.appendChild(copy);
    return copy;
  }
  setProperties(properties) {
    const [[key, value]] = Object.entries(properties);
    const variant = this.main.parent.children.find((c) => c.name === `${key}=${value}`);
    if (!variant) throw new Error(`Unknown variant ${key}=${value}`);
    const { fills, children } = variant.clone();
    Object.assign(this, { main: variant, fills, children });
    for (const child of children) child.parent = this;
  }
}

const root = new Node("DOCUMENT");
let page = new Node("PAGE");
root.appendChild(page);
const create = (type) => () => {
  const node = new Node(type);
  page.appendChild(node);
  return node;
};

let finish;
const finished = new Promise((resolve) => {
  finish = resolve;
});
const figma = {
  root,
  get currentPage() {
    return page;
  },
  createFrame: create("FRAME"),
  createComponent: create("COMPONENT"),
  createText: create("TEXT"),
  createPage() {
    const created = new Node("PAGE");
    root.appendChild(created);
    return created;
  },
  async setCurrentPageAsync(next) {
    page = next;
  },
  async loadFontAsync({ style }) {
    loadedFonts.add(style);
  },
  combineAsVariants(nodes, parent) {
    const set = new Node("COMPONENT_SET");
    parent.appendChild(set);
    for (const node of nodes) set.appendChild(node);
    return set;
  },
  variables: {
    createVariableCollection: () => ({ defaultModeId: "0" }),
    createVariable: () => ({ setValueForMode() {} }),
    setBoundVariableForPaint: (paint) => paint,
  },
  viewport: { scrollAndZoomIntoView() {} },
  closePlugin: (result) => finish(result),
};
vm.runInNewContext(readFileSync(new URL("code.js", dist), "utf8"), { figma, console });
const result = await finished;
if (!result.startsWith("Done")) errors.push(result);

// --- Accessibility checks ---------------------------------------------------------------
const luminance = ({ r, g, b }) =>
  [r, g, b]
    .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
    .reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i], 0);
const contrast = (a, b) => {
  const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (high + 0.05) / (low + 0.05);
};
const counts = { texts: 0, targets: 0 };

function checkTarget(node, background) {
  counts.targets++;
  if (!(node.minHeight >= 44)) errors.push(`Touch target under 44 px: ${node.name}`);
  const border = node.strokes[0]?.color;
  if (border && contrast(border, background) < 3) errors.push(`Border under 3:1: ${node.name}`);
}

function check(node, background) {
  const own = node.fills[0]?.color;
  if (node.type === "TEXT") {
    counts.texts++;
    const ratio = contrast(own, background);
    if (ratio < 4.5) errors.push(`Contrast ${ratio.toFixed(2)}: ${node.name}`);
    return;
  }
  if (node.name.startsWith("Button /") || node.name === "Control") checkTarget(node, background);
  for (const child of node.children) if (child.visible) check(child, own ?? background);
}
for (const each of root.children)
  for (const node of each.children) check(node, { r: 1, g: 1, b: 1 });

// --- HTML preview -----------------------------------------------------------------------
const rgb = ({ r, g, b }) => `rgb(${[r, g, b].map((c) => Math.round(c * 255)).join(" ")})`;
const escape = (value) => String(value).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const WEIGHT = { Regular: 400, Medium: 500, "Semi Bold": 600, Bold: 700 };
const flexAlign = (value) => (value === "CENTER" ? "center" : "flex-start");

function sizeCss(node, parentMode) {
  if (node._sizing === "FILL") {
    return parentMode === "HORIZONTAL" ? "flex:1;min-width:0" : "align-self:stretch";
  }
  return node._sizing === "FIXED" ? `width:${node.width}px` : "";
}

function textHtml(node, size) {
  const font = `${WEIGHT[node.fontName.style]} ${node.fontSize}px/${node.lineHeight.value}px Inter,Arial`;
  const wrap = node._sizing === "FILL" ? "pre-wrap" : "pre";
  const style = `${size};font:${font};color:${rgb(node.fills[0].color)};white-space:${wrap}`;
  return `<div style="${style}">${escape(node.characters)}</div>`;
}

function html(node, parentMode) {
  if (!node.visible) return "";
  const size = sizeCss(node, parentMode);
  if (node.type === "TEXT") return textHtml(node, size);
  const [background] = node.fills;
  const [stroke] = node.strokes;
  const style = [
    size,
    "box-sizing:border-box;display:flex;flex-shrink:0",
    `flex-direction:${node.layoutMode === "HORIZONTAL" ? "row" : "column"}`,
    `flex-wrap:${node.layoutWrap ? "wrap" : "nowrap"}`,
    `gap:${node.itemSpacing ?? 0}px`,
    `padding:${node.paddingTop ?? 0}px ${node.paddingLeft ?? 0}px`,
    `justify-content:${flexAlign(node.primaryAxisAlignItems)}`,
    `align-items:${flexAlign(node.counterAxisAlignItems)}`,
    `border-radius:${node.cornerRadius ?? 0}px`,
    `min-height:${node.minHeight ?? 0}px`,
    background ? `background:${rgb(background.color)}` : "",
    stroke ? `box-shadow:inset 0 0 0 ${node.strokeWeight}px ${rgb(stroke.color)}` : "",
  ].join(";");
  const content = node.children.map((child) => html(child, node.layoutMode)).join("");
  return `<div data-name="${escape(node.name)}" style="${style}">${content}</div>`;
}

// Every frame sits next to its caption, as in Figma.
const sections = root.children.map((each) => {
  const frames = each.children.map((node) => `<div>${html(node)}</div>`).join("");
  return `<h1>${escape(each.name)}</h1><section>${frames}</section>`;
});
writeFileSync(
  new URL("preview.html", dist),
  `<!doctype html><meta charset="utf-8"><title>Preview</title>
<style>body{margin:24px;font-family:Arial}section{display:flex;flex-wrap:wrap;gap:32px;align-items:flex-start}</style>
${sections.join("")}`,
);

console.log(result, `Checked ${counts.texts} texts and ${counts.targets} touch targets.`);
for (const error of new Set(errors)) console.error("FAIL", error);
process.exitCode = errors.length ? 1 : 0;
