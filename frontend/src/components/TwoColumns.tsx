import Box from "@mui/material/Box";
import type { ReactNode } from "react";

type Props = { first: ReactNode; second: ReactNode };

/**
 * One column on a phone; side by side from a tablet up, the first a third as wide (the
 * design's desktop detail, D2). The order in the HTML is the reading order in both.
 */
export function TwoColumns({ first, second }: Props) {
  return (
    <Box
      sx={{
        display: "grid",
        gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "minmax(0, 1fr) minmax(0, 2fr)" },
        gap: 3,
        alignItems: "start",
      }}
    >
      <div>{first}</div>
      <div>{second}</div>
    </Box>
  );
}
