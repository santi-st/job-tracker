import { box, paragraph, text } from "./primitives";

interface Flow {
  title: string;
  /** A step ending in "?" is drawn as a decision. */
  paths: string[][];
}

const FLOWS: Flow[] = [
  {
    title: "A. Start following a Job Application",
    paths: [
      ["1.3 Register", "1.1 Sign in", "2.2 Empty list", "4.1 New", "Valid data?", "Yes: 3.1 Detail"],
      ["Valid data?", "No: 4.2 Error", "Fix and resubmit"],
    ],
  },
  {
    title: "B. Schedule an Interview",
    paths: [
      ["2.1 List", "Is it closed?", "No: 3.1 Detail", "5.1 Schedule", "3.1 Detail (Interviewing)"],
      ["Is it closed?", "Yes: 3.2 Closed, no Schedule action"],
    ],
  },
  {
    title: "C. Reschedule or resolve an Interview",
    paths: [
      ["3.1 Detail", "Has the date passed?", "No: 5.2 Reschedule", "3.1 Detail"],
      ["Has the date passed?", "Yes: did it take place?", "Yes: Mark as completed"],
      ["Yes: did it take place?", "No: Reschedule or cancel", "Set back to scheduled (undo)"],
    ],
  },
  {
    title: "D. Close a Job Application",
    paths: [
      ["3.1 Detail", "3.3 Change status", "Is it a final status?", "Yes: 3.2 Closed"],
      ["Is it a final status?", "No: 3.1 Detail"],
    ],
  },
];

function step(label: string): FrameNode {
  const decision = label.endsWith("?");
  return box(
    label,
    {
      width: 200,
      padX: 12,
      padY: 12,
      radius: decision ? 24 : 4,
      background: decision ? "amberSoft" : "surface",
      stroke: "border",
    },
    [paragraph(label, "label")],
  );
}

function path(labels: string[]): FrameNode {
  const row: SceneNode[] = [];
  labels.forEach((label, index) => {
    if (index > 0) row.push(text("→", "heading"));
    row.push(step(label));
  });
  return box("Path", { direction: "HORIZONTAL", gap: 12, align: "CENTER" }, row);
}

export function renderFlows(): FrameNode {
  return box(
    "User flows",
    { gap: 48, padX: 48, padY: 48, background: "background" },
    FLOWS.map((flow) =>
      box(flow.title, { gap: 16 }, [text(flow.title, "heading"), ...flow.paths.map(path)]),
    ),
  );
}
