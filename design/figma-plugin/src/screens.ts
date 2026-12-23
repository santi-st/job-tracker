import { badge, button, card, field, type Application, type ButtonKind, type Status } from "./components";
import { box, fill, paragraph, text } from "./primitives";
import { DESKTOP, MOBILE } from "./tokens";

export interface Screen {
  name: string;
  /** Keyboard and screen reader behavior, shown above the screen. */
  focusOrder: string;
  build: () => SceneNode[];
  desktop?: boolean;
}

// Fictional data: nothing here comes from a real job search.
const ACME: Application = {
  position: "Senior Fullstack Engineer",
  company: "Acme Data",
  status: "Interviewing",
  next: "Thu 10 Dec, 15:00",
};
const CLOSED: Application = {
  position: "Frontend Engineer",
  company: "Umbrella Labs",
  status: "Rejected",
};
const APPLICATIONS: Application[] = [
  ACME,
  { position: "Backend Developer", company: "Globex", status: "Applied" },
  { position: "Python Engineer", company: "Initech", status: "Offer" },
  CLOSED,
];
const FORM_VALUES = { company: ACME.company, position: ACME.position, url: "https://example.com/jobs/1" };

const column = (name: string, gap: number, children: SceneNode[]) =>
  fill(box(name, { gap }, children.map((child) => fill(child))));

const header = (title: string, back?: string) =>
  fill(
    box("Header", { gap: 4 }, [
      // Not filled: the back link stays on the left.
      ...(back ? [button(`‹ ${back}`, "Ghost")] : []),
      paragraph(title, "title"),
    ]),
  );

const panel = (name: string, children: SceneNode[]) =>
  fill(
    box(
      name,
      { gap: 12, padX: 16, padY: 16, radius: 12, background: "surface", stroke: "divider" },
      children,
    ),
  );

const alert = (message: string) =>
  fill(
    box("Alert", { padX: 16, padY: 12, radius: 8, background: "dangerSoft", stroke: "danger" }, [
      paragraph(message, "body", "redText"),
    ]),
  );

const message = (title: string, body: string, action: string) =>
  panel("Message", [
    paragraph(title, "heading"),
    paragraph(body, "body", "muted"),
    fill(button(action)),
  ]);

const listTop = (filter = "All") => [
  header("Job Applications"),
  fill(button("New Job Application")),
  field("Filter by status", `${filter}  ▾`),
];

const skeleton = () =>
  panel(
    "Skeleton",
    [96, 240, 160].map((width) =>
      box("Line", { width, minHeight: 24, background: "divider", radius: 4 }),
    ),
  );

// Full width on a phone; side by side on desktop, where a full-width button looks stretched.
const buttonGroup = (labels: string[], kind: ButtonKind, desktop: boolean): SceneNode[] => {
  if (!desktop) return labels.map((label) => fill(button(label, kind)));
  const buttons = labels.map((label) => button(label, kind));
  return [box("Actions", { direction: "HORIZONTAL", gap: 12 }, buttons)];
};

const interview = (
  date: string,
  status: Status,
  actions: string[],
  { hint = "", desktop = false } = {},
) =>
  panel(`Interview / ${date}`, [
    badge(status),
    paragraph(date, "strong"),
    ...(hint ? [paragraph(hint, "small", "muted")] : []),
    ...buttonGroup(actions, "Secondary", desktop),
  ]);

const summary = (application: Application, canChangeStatus: boolean) =>
  panel("Summary", [
    badge(application.status),
    paragraph(application.company, "body", "muted"),
    fill(button("Open job posting (new tab)", "Ghost")),
    ...(canChangeStatus ? [fill(button("Change status", "Secondary"))] : []),
    fill(button("Edit", "Secondary")),
    fill(button("Delete", "Danger")),
  ]);

const interviews = (desktop = false) => [
  paragraph("Interviews", "heading"),
  ...buttonGroup(["Schedule interview"], "Primary", desktop),
  interview("Thu 10 Dec 2026, 15:00", "Scheduled", ["Reschedule", "Cancel interview"], { desktop }),
  interview(
    "Mon 30 Nov 2026, 11:00",
    "Scheduled",
    ["Mark as completed", "Reschedule", "Cancel interview"],
    { hint: "This date has passed. Did it take place?", desktop },
  ),
  interview("Fri 20 Nov 2026, 10:00", "Completed", ["Set back to scheduled"], { desktop }),
];

const NOTE = {
  date: "Thu 10 Dec 2026, 11:15",
  body: "First call with the recruiter. Remote, four-person team, FastAPI and Next.js.",
};

const note = (date: string, body: string, desktop = false) =>
  panel(`Note / ${date}`, [
    paragraph(date, "strong"),
    paragraph(body),
    ...(desktop
      ? [box("Actions", { direction: "HORIZONTAL", gap: 12 }, [button("Edit", "Secondary"), button("Delete", "Danger")])]
      : [fill(button("Edit", "Secondary")), fill(button("Delete", "Danger"))]),
  ]);

const newNote = (desktop = false) => [
  paragraph("Notes", "heading"),
  field("New note", " \n \n ", "What you talked about, and with whom."),
  ...buttonGroup(["Add note"], "Primary", desktop),
];

const notes = (desktop = false) => [
  ...newNote(desktop),
  note(
    "Fri 18 Dec 2026, 16:40",
    "Call with the tech lead.\nThey liked the outbox example. Next step: system design, one hour.",
    desktop,
  ),
  note(NOTE.date, NOTE.body, desktop),
];

const actions = (submit: string) =>
  column("Actions", 12, [button(submit), button("Cancel", "Secondary")]);

const applicationFields = (companyField: SceneNode) => [
  companyField,
  field("Position (required)", FORM_VALUES.position),
  field("Job posting URL (optional)", FORM_VALUES.url, "Starts with http:// or https://"),
];

const validCompany = () => field("Company (required)", FORM_VALUES.company);

const newForm = (companyField: SceneNode) => [
  header("New Job Application", "Back"),
  ...applicationFields(companyField),
  field("Status", "Applied  ▾"),
  actions("Create"),
];

const interviewForm = (date: string, time: string, help: string, submit: string) => [
  field("Date (required)", date),
  field("Time (required)", time, "Your time zone: Buenos Aires (GMT-3)"),
  paragraph(help, "small", "muted"),
  actions(submit),
];

const loginForm = () => [
  field("Email", "you@example.com"),
  field("Password", "••••••••"),
  fill(button("Sign in")),
  fill(button("Create an account", "Ghost")),
];

const MOBILE_SCREENS: Screen[] = [
  {
    name: "1.1 Sign in",
    focusOrder: "Email → Password → Sign in → Create an account",
    build: () => [header("Sign in"), ...loginForm()],
  },
  {
    name: "1.2 Sign in / Error",
    focusOrder: "Focus moves to the alert. It doesn't reveal which field is wrong.",
    build: () => [header("Sign in"), alert("Incorrect email or password."), ...loginForm()],
  },
  {
    name: "1.3 Register",
    focusOrder: "Full name → Email → Password → Create account → I already have an account",
    build: () => [
      header("Create an account"),
      field("Full name (optional)", "Alex Doe"),
      field("Email (required)", "you@example.com"),
      field("Password (required)", "••••••••", "Between 8 and 128 characters"),
      fill(button("Create account")),
      fill(button("I already have an account", "Ghost")),
    ],
  },
  {
    name: "2.1 List",
    focusOrder: "New → Filter → Cards, top to bottom. Each card is a single link.",
    build: () => [...listTop(), ...APPLICATIONS.map((item) => fill(card(item)))],
  },
  {
    name: "2.2 List / Empty",
    focusOrder: "New Job Application",
    build: () => [
      header("Job Applications"),
      message(
        "No Job Applications yet",
        "Add the first one to follow its status and interviews.",
        "New Job Application",
      ),
    ],
  },
  {
    name: "2.3 List / No results",
    focusOrder: "New → Filter → Clear filter",
    build: () => [
      ...listTop("Accepted"),
      message("Nothing with this status", "No Job Application is Accepted.", "Clear filter"),
    ],
  },
  {
    name: "2.4 List / Loading",
    focusOrder: "Announced as “Loading”. The skeleton is hidden from screen readers.",
    build: () => [...listTop(), skeleton(), skeleton(), skeleton()],
  },
  {
    name: "2.5 List / Error",
    focusOrder: "Focus moves to the message → Try again",
    build: () => [
      header("Job Applications"),
      message("We couldn't load the list", "Check your connection and try again.", "Try again"),
    ],
  },
  {
    name: "3.1 Detail",
    focusOrder: "Back → Posting → Change status → Edit → Delete → Schedule → Interviews → New note → Add note → Notes",
    build: () => [
      header(ACME.position, "Job Applications"),
      summary(ACME, true),
      ...interviews(),
      ...notes(),
    ],
  },
  {
    name: "3.2 Detail / Closed",
    focusOrder: "Back → Posting → Edit → Delete → Notes. A final status can't change, but notes can still be added.",
    build: () => [
      header(CLOSED.position, "Job Applications"),
      summary(CLOSED, false),
      paragraph("Interviews", "heading"),
      paragraph("This Job Application is closed: interviews can't be scheduled.", "body", "muted"),
      interview("Fri 13 Nov 2026, 10:00", "Completed", []),
      ...newNote(),
      paragraph("No notes yet.", "body", "muted"),
    ],
  },
  {
    name: "3.3 Change status",
    focusOrder: "Focus is trapped in the dialog. Esc closes it and returns to its trigger.",
    build: () => [
      header("Change status"),
      paragraph("Current status: Interviewing"),
      column("Options", 12, [
        button("Offer", "Secondary"),
        button("Rejected", "Secondary"),
        button("Withdrawn", "Secondary"),
      ]),
      paragraph(
        "Rejected and Withdrawn are final: you won't be able to change the status again.",
        "small",
        "muted",
      ),
      fill(button("Cancel", "Ghost")),
    ],
  },
  {
    name: "3.4 Delete",
    focusOrder: "Initial focus on Keep it, the safe option.",
    build: () => [
      header("Delete this Job Application?"),
      paragraph("Its interviews and notes are deleted too. This can't be undone."),
      column("Actions", 12, [button("Keep it", "Secondary"), button("Delete", "Danger")]),
    ],
  },
  {
    name: "3.5 Edit note",
    focusOrder: "In the same card. Focus starts on the text. Cancel returns it to Edit.",
    build: () => [
      paragraph("Notes", "heading"),
      panel(`Note / ${NOTE.date}`, [
        paragraph(NOTE.date, "strong"),
        field("Edit note", NOTE.body),
        fill(button("Save")),
        fill(button("Cancel", "Secondary")),
      ]),
    ],
  },
  {
    name: "3.6 Delete note",
    focusOrder: "Initial focus on Keep it, the safe option. After deleting, it moves to “Note deleted.”",
    build: () => [
      header("Delete this note?"),
      paragraph("This can't be undone."),
      column("Actions", 12, [button("Keep it", "Secondary"), button("Delete", "Danger")]),
    ],
  },
  {
    name: "4.1 New",
    focusOrder: "Back → Company → Position → URL → Status → Create → Cancel",
    build: () => newForm(validCompany()),
  },
  {
    name: "4.2 New / Error",
    focusOrder: "Focus moves to the first invalid field, whose error is linked to it.",
    build: () =>
      newForm(field("Company (required)", " ", "Error: enter the company name.", "Error")),
  },
  {
    name: "4.3 Edit",
    focusOrder: "Back → Company → Position → URL → Save → Cancel",
    build: () => [
      header("Edit Job Application", "Back"),
      ...applicationFields(validCompany()),
      actions("Save changes"),
    ],
  },
  {
    name: "5.1 Schedule",
    focusOrder: "Back → Date → Time → Schedule → Cancel",
    build: () => [
      header("Schedule interview", "Back"),
      ...interviewForm(
        "10 / 12 / 2026",
        "15:00",
        "If the status is Applied, it moves to Interviewing. You can use a past date to record an interview that already took place.",
        "Schedule",
      ),
    ],
  },
  {
    name: "5.2 Reschedule",
    focusOrder: "Back → Date → Time → Save → Cancel",
    build: () => [
      header("Reschedule interview", "Back"),
      ...interviewForm(
        "11 / 12 / 2026",
        "16:30",
        "Currently: Thu 10 Dec 2026, 15:00.",
        "Save new date",
      ),
    ],
  },
];

const GRID = { gap: 24, card: 384, content: 1200 };

const gridCard = (application: Application) => {
  const node = card(application);
  node.resize(GRID.card, node.height);
  node.layoutSizingVertical = "HUG";
  return node;
};

const DESKTOP_SCREENS: Screen[] = [
  {
    name: "D1 List",
    desktop: true,
    focusOrder: "Same as mobile: New → Filter → Cards, row by row.",
    build: () => [
      box("Controls", { width: GRID.card, gap: 16 }, listTop()),
      box(
        "Cards",
        { direction: "HORIZONTAL", gap: GRID.gap, wrap: true, width: GRID.content },
        APPLICATIONS.map(gridCard),
      ),
    ],
  },
  {
    name: "D2 Detail",
    desktop: true,
    focusOrder: "Same as mobile: summary column first, then interviews and notes.",
    build: () => [
      header(ACME.position, "Job Applications"),
      box("Columns", { direction: "HORIZONTAL", gap: GRID.gap, width: GRID.content }, [
        box("Summary column", { width: GRID.card }, [summary(ACME, true)]),
        box("Interviews column", { width: GRID.content - GRID.card - GRID.gap, gap: 16 }, [
          ...interviews(true),
          ...notes(true),
        ]),
      ]),
    ],
  },
];

export const SCREENS = [...MOBILE_SCREENS, ...DESKTOP_SCREENS];

export function renderScreen(screen: Screen): FrameNode {
  const { width, height } = screen.desktop ? DESKTOP : MOBILE;
  return box(
    screen.name,
    {
      width,
      minHeight: height,
      gap: 16,
      padX: screen.desktop ? 40 : 16,
      padY: 24,
      background: "background",
    },
    screen.build(),
  );
}

export function renderCaption(screen: Screen): FrameNode {
  const { width } = screen.desktop ? DESKTOP : MOBILE;
  return box(`Notes / ${screen.name}`, { width, gap: 4, background: "surface" }, [
    text(screen.name, "heading"),
    paragraph(`Focus order: ${screen.focusOrder}`, "small", "muted"),
  ]);
}
