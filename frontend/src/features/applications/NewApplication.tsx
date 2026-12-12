import { submitNew } from "./actions";
import { ApplicationForm } from "./ApplicationForm";

const BLANK = { company: "", position: "", jobUrl: "", status: "applied" };

/** Wireframes 4.1 and 4.2. */
export function NewApplication() {
  return (
    <ApplicationForm
      action={submitNew}
      initial={BLANK}
      submitLabel="Create"
      pendingLabel="Creating…"
      cancelHref="/applications"
    />
  );
}
