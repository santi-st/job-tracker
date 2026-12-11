import Box from "@mui/material/Box";
import type { ReactNode } from "react";

type Props = {
  /** "ul" when the items are a list (then each child is an <li>). */
  component?: "ul" | "div";
  children?: ReactNode;
};

/** Items one under the other, with the design's spacing between them. */
export function Stack({ component = "div", children }: Props) {
  return (
    <Box
      component={component}
      sx={{ display: "flex", flexDirection: "column", gap: 2, m: 0, p: 0, listStyle: "none" }}
    >
      {children}
    </Box>
  );
}
