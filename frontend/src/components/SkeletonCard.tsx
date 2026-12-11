import Skeleton from "@mui/material/Skeleton";

import { Panel } from "./Panel";

// The line widths of the wireframe's skeleton (2.4).
const LINE_WIDTHS = [96, 240, 160];

/** A grey placeholder card. Decorative: whoever renders it announces the loading once. */
export function SkeletonCard() {
  return (
    <Panel aria-hidden>
      {LINE_WIDTHS.map((width) => (
        <Skeleton key={width} variant="rounded" width={width} height={24} />
      ))}
    </Panel>
  );
}
