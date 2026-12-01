import { buildComponents } from "./components";
import { renderFlows } from "./flows";
import { prepare } from "./primitives";
import { renderCaption, renderScreen, SCREENS, type Screen } from "./screens";

const GAP = 80;
const SCREENS_PER_ROW = 6;

async function openPage(name: string): Promise<void> {
  const page = figma.createPage();
  page.name = name;
  await figma.setCurrentPageAsync(page);
}

function startsRow(screen: Screen, index: number): boolean {
  const firstDesktop = screen.desktop === true && !SCREENS[index - 1]?.desktop;
  return index > 0 && (firstDesktop || (!screen.desktop && index % SCREENS_PER_ROW === 0));
}

function placeScreens(): void {
  let x = 0;
  let y = 0;
  let rowBottom = 0;
  SCREENS.forEach((screen, index) => {
    if (startsRow(screen, index)) {
      x = 0;
      y = rowBottom + GAP;
    }
    const caption = renderCaption(screen);
    const frame = renderScreen(screen);
    caption.x = frame.x = x;
    caption.y = y;
    frame.y = y + caption.height + 16;
    x += frame.width + GAP;
    rowBottom = Math.max(rowBottom, frame.y + frame.height);
  });
}

async function main(): Promise<string> {
  // Never touches existing work: prototype links and manual edits would be lost.
  const page = figma.currentPage;
  if (figma.root.children.length > 1 || page.children.length > 0) {
    return "Run this in a new, empty design file. Nothing was changed.";
  }
  await prepare();
  page.name = "1. User flows";
  renderFlows();
  // Three pages at most: the Starter plan may limit them.
  await openPage("2. Components");
  buildComponents();
  await openPage("3. Screens");
  placeScreens();
  figma.viewport.scrollAndZoomIntoView(figma.currentPage.children);
  return `Done: ${SCREENS.length} screens.`;
}

main()
  .then((result) => figma.closePlugin(result))
  .catch((error: unknown) => {
    console.error(error);
    figma.closePlugin(`Failed: ${String(error)}`);
  });
