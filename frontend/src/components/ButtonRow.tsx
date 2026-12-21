import Box from "@mui/material/Box";
import type { ReactNode } from "react";

/** Buttons side by side, wrapping onto a new line when they don't fit (a phone). */
export function ButtonRow({ children }: { children: ReactNode }) {
  return <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1.5 }}>{children}</Box>;
}
