import { notFound } from "next/navigation";

import { submitEdit } from "./actions";
import { ApplicationForm } from "./ApplicationForm";
import { getApplication } from "./queries";

/** Wireframe 4.3: the form, filled with what's saved. */
export async function EditApplication({ id }: { id: number }) {
  const application = await getApplication(id);
  if (!application) {
    notFound();
  }
  const { company, position, status, jobUrl } = application;
  return (
    <ApplicationForm
      // bind fixes the action's first argument: the form only sends its own fields.
      action={submitEdit.bind(null, id)}
      initial={{ company, position, status, jobUrl: jobUrl ?? "" }}
      submitLabel="Save changes"
      pendingLabel="Saving…"
      cancelHref={`/applications/${id}`}
      withStatus={false}
    />
  );
}
