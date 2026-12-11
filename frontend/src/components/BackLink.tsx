import type { ReactNode } from "react";

import { LinkButton } from "./Button";

type Props = { href: string; children: ReactNode };

/** "‹ Job Applications": where the page came from. Named by its destination. */
export function BackLink({ href, children }: Props) {
  return (
    <LinkButton href={href}>
      {/* Decoration: a screen reader would read it as "single left-pointing angle quote". */}
      <span aria-hidden="true">‹&nbsp;</span>
      {children}
    </LinkButton>
  );
}
