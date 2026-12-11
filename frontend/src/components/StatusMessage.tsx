"use client";

import type { ReactNode } from "react";

import { focusOnMount } from "./focus-on-mount";
import { Panel } from "./Panel";
import { Text } from "./Text";

type Props = {
  title: string;
  text: string;
  action?: ReactNode;
  /** An error is announced and takes the focus; an empty state stays quiet. */
  isError?: boolean;
};

/**
 * A panel that replaces content that isn't there: empty, no results, or failed to load.
 * A Client Component because of the focus ref (a function); `action` can still be
 * anything a Server Component renders.
 */
export function StatusMessage({ title, text, action, isError = false }: Props) {
  const errorProps = isError ? { role: "alert", tabIndex: -1, ref: focusOnMount } : {};
  return (
    <Panel component="section" {...errorProps}>
      <Text variant="heading">{title}</Text>
      <Text muted>{text}</Text>
      {action}
    </Panel>
  );
}
