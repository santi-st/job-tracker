import Paper from "@mui/material/Paper";
import Skeleton from "@mui/material/Skeleton";

// The line widths of the wireframe's skeleton (2.4).
const LINE_WIDTHS = [96, 240, 160];

/** A grey placeholder card. Decorative: whoever renders it announces the loading once. */
export function SkeletonCard() {
  return (
    <Paper
      variant="outlined"
      aria-hidden="true"
      sx={{ display: "flex", flexDirection: "column", gap: 1.5, p: 2, borderRadius: 3 }}
    >
      {LINE_WIDTHS.map((width) => (
        <Skeleton key={width} variant="rounded" width={width} height={24} />
      ))}
    </Paper>
  );
}
