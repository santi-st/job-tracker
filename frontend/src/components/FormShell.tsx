"use client";

import type { ComponentProps } from "react";

import { Button, LinkButton } from "./Button";
import { FormFrame } from "./FormFrame";

type Props = Omit<ComponentProps<typeof FormFrame>, "buttons" | "maxWidth"> & {
  submitLabel: string;
  pendingLabel: string;
  cancelHref: string;
};

/** A form with a page of its own: Submit, and a Cancel that goes somewhere else. */
export function FormShell({ submitLabel, pendingLabel, cancelHref, ...frame }: Props) {
  return (
    <FormFrame
      {...frame}
      maxWidth={480}
      buttons={
        <>
          <Button type="submit" disabled={frame.pending}>
            {frame.pending ? pendingLabel : submitLabel}
          </Button>
          <LinkButton href={cancelHref} variant="secondary">
            Cancel
          </LinkButton>
        </>
      }
    />
  );
}
