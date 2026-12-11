import Box from "@mui/material/Box";
import type { ReactNode } from "react";

type Props = {
  /** "ul" when the cards are a list (then each child is an <li>). */
  component?: "ul" | "div";
  role?: string;
  "aria-label"?: string;
  children?: ReactNode;
};

/** Cards in one column on a phone, side by side on a wide screen (wireframe D1). */
export function CardGrid({ component = "div", ...props }: Props) {
  return (
    <Box
      component={component}
      sx={{
        display: "grid",
        gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))",
        gap: 2,
        m: 0,
        p: 0,
        listStyle: "none",
      }}
      {...props}
    />
  );
}
