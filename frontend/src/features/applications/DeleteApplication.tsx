"use client";

import { useRouter } from "next/navigation";

import { ConfirmDelete } from "@/components/ConfirmDelete";

/** Returns why it failed. Once it's deleted it doesn't return: it goes to the list. */
type Action = (error: string | null) => Promise<string | null>;

/** The button and its confirmation (wireframe 3.4). New on every visit, like ChangeStatus. */
export function DeleteApplication({ action }: { action: Action }) {
  const { bfcacheId } = useRouter();
  return (
    <ConfirmDelete
      key={bfcacheId}
      title="Delete this Job Application?"
      warning="Its interviews and notes are deleted too. This can't be undone."
      action={action}
    />
  );
}
